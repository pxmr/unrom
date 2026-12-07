import type { Env, Field, NavigationKind } from "./types.ts";

/**
 * The shared core: reads config, resolves the ids the selected fields need,
 * and reports one event per committed URL change. It knows nothing about which
 * facts are collected — that is decided at build time by the field list.
 */

const VISIT_TIMEOUT_MS = 60;

interface Config {
  endpoint: string;
  domains: string[];
  namespace: string;
}

export function start(fields: readonly Field[]): void {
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

  const needsVisit = fields.some((field) => field.key === "visit");
  const needsTab = needsVisit || fields.some((field) => field.key === "tab");

  let ready = false;
  let last = "";
  let kind: NavigationKind = initialKind();
  let tab: string | undefined;
  let visit: string | undefined;
  let channel: BroadcastChannel | undefined;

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
    const area = safeSession();
    if (needsTab) {
      tab =
        (area ? read(area, `${config.namespace}.tab`) : undefined) ?? mint();
      if (area) write(area, `${config.namespace}.tab`, tab);
    }
    if (needsVisit) visit = await resolveVisit(config.namespace, area, tab);
    ready = true;
    report();
  }

  /** One visit id per origin while any tab is open; no timer, nothing persists. */
  function resolveVisit(
    namespace: string,
    area: Storage | undefined,
    tabId?: string,
  ): Promise<string> {
    const key = `${namespace}.visit`;
    const stored = area ? read(area, key) : undefined;
    if (stored) {
      hold(namespace, stored);
      return Promise.resolve(stored);
    }

    const shared = makeChannel(namespace);
    if (!shared) {
      const id = mint();
      if (area) write(area, key, id);
      return Promise.resolve(id);
    }

    return ask(shared, tabId).then((existing) => {
      const id = existing ?? mint();
      if (area) write(area, key, id);
      hold(namespace, id);
      return id;
    });
  }

  function makeChannel(namespace: string): BroadcastChannel | undefined {
    if (typeof BroadcastChannel === "undefined") return undefined;
    try {
      channel = new BroadcastChannel(`${namespace}.visit`);
      return channel;
    } catch {
      return undefined;
    }
  }

  function ask(
    shared: BroadcastChannel,
    tabId?: string,
  ): Promise<string | undefined> {
    return new Promise((resolve) => {
      const finish = (value?: string) => {
        clearTimeout(timer);
        shared.removeEventListener("message", onMessage);
        resolve(value);
      };
      const timer = setTimeout(() => finish(), VISIT_TIMEOUT_MS);
      const onMessage = (event: MessageEvent) => {
        const data = event.data as { type?: string; visit?: unknown };
        if (data?.type === "have" && typeof data.visit === "string")
          finish(data.visit);
      };
      shared.addEventListener("message", onMessage);
      shared.postMessage({ type: "who", tab: tabId });
    });
  }

  /** Answer later tabs so they adopt this visit instead of minting one. */
  function hold(namespace: string, id: string): void {
    const shared = channel ?? makeChannel(namespace);
    if (!shared) return;
    if (channel === shared && sharedHandlers.has(shared)) return;
    sharedHandlers.add(shared);
    shared.addEventListener("message", (event: MessageEvent) => {
      const data = event.data as { type?: string };
      if (data?.type === "who") shared.postMessage({ type: "have", visit: id });
    });
  }

  const sharedHandlers = new WeakSet<BroadcastChannel>();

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

function mint(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function read(area: Storage | undefined, key: string): string | undefined {
  if (!area) return undefined;
  try {
    return area.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function write(area: Storage | undefined, key: string, value: string): void {
  if (!area) return;
  try {
    area.setItem(key, value);
  } catch {
    // Private mode or disabled storage: the id still works for this document.
  }
}

function safeSession(): Storage | undefined {
  try {
    return sessionStorage;
  } catch {
    return undefined;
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
