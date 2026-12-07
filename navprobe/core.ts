import type { Env, Field, NavigationKind } from "./types.ts";

/**
 * Resolvers for the identifier fields. The build only imports the ones whose
 * fields are selected, so a build without identifiers contains no storage code
 * at all — not even a branch that could reach it.
 */
export interface IdResolvers {
  tab?: (namespace: string) => string | undefined;
  visit?: (namespace: string) => Promise<string>;
}

/**
 * The shared core: reads config, reports one event per committed URL change.
 * It knows nothing about which facts are collected or which identifiers exist;
 * both are decided at build time by the field list and the resolvers.
 */

interface Config {
  endpoint: string;
  domains: string[];
  namespace: string;
}

export function start(fields: readonly Field[], ids: IdResolvers = {}): void {
  const script = document.currentScript as HTMLScriptElement | null;
  if (!script) return;

  const config: Config = {
    endpoint: script.getAttribute("data-endpoint") || "/navprobe",
    domains: (script.getAttribute("data-domains") || "")
      .split(",")
      .map((host) => host.trim())
      .filter(Boolean),
    namespace: script.getAttribute("data-namespace") || "navprobe",
  };

  // Opt-out for previews and other hosts that happen to load the page.
  if (config.domains.length > 0 && !config.domains.includes(location.hostname))
    return;

  const needsTab = fields.some((field) => field.key === "tab");
  const needsVisit = fields.some((field) => field.key === "visit");

  let ready = false;
  let last = "";
  let kind: NavigationKind = initialKind();
  let tab: string | undefined;
  let visit: string | undefined;

  // Live references, not copied values: a field reads the browser itself, so
  // removing a field removes the only code that touches that fact.
  const environment = (): Env => ({
    kind,
    elapsed: performance.now(),
    location,
    document,
    screen,
    navigator,
    tab,
    visit,
  });

  function report(): void {
    if (!ready) return;
    const current = environment();
    const url = current.location.pathname + current.location.search;
    if (url === last) return;
    last = url;

    const payload: Record<string, unknown> = { v: 1 };
    for (const field of fields) {
      const value = field.collect(current);
      if (value !== undefined) payload[field.key] = value;
    }
    send(config.endpoint, JSON.stringify(payload));
  }

  function observe(): void {
    if (window.navigation) {
      window.navigation.addEventListener("currententrychange", (event) => {
        kind = event.navigationType ?? "push";
        report();
      });
    } else {
      const push = history.pushState.bind(history);
      const replace = history.replaceState.bind(history);
      history.pushState = (...args: Parameters<History["pushState"]>) => {
        push(...args);
        kind = "push";
        report();
      };
      history.replaceState = (...args: Parameters<History["replaceState"]>) => {
        replace(...args);
        kind = "replace";
        report();
      };
      addEventListener("popstate", () => {
        kind = "traverse";
        report();
      });
    }

    // A back-forward cache restore is a new view of an old document.
    addEventListener("pageshow", (event) => {
      if ((event as PageTransitionEvent).persisted) {
        kind = "restore";
        report();
      }
    });
  }

  async function prepare(): Promise<void> {
    if (needsTab) tab = ids.tab?.(config.namespace);
    if (needsVisit) visit = await ids.visit?.(config.namespace);
    ready = true;
    report();
  }

  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener(
      "prerenderingchange",
      () => {
        kind = "load";
        observe();
        void prepare();
      },
      { once: true },
    );
  } else {
    observe();
    void prepare();
  }
}

function initialKind(): NavigationKind {
  try {
    const [entry] = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[];
    switch (entry?.type) {
      case "reload":
        return "reload";
      case "back_forward":
        return "traverse";
      default:
        return "load";
    }
  } catch {
    return "load";
  }
}

function send(endpoint: string, body: string): void {
  if (
    navigator.sendBeacon?.(
      endpoint,
      new Blob([body], { type: "application/json" }),
    )
  ) {
    return;
  }
  void fetch(endpoint, {
    method: "POST",
    body,
    keepalive: true,
    headers: { "content-type": "application/json" },
  }).catch(() => {
    // A lost pageview is not worth retrying or surfacing.
  });
}
