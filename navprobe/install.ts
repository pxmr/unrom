import { observeViews } from "./detect.ts";
import { extract } from "./extract.ts";
import { send } from "./transport.ts";
import type { Env, Field, NavigationKind } from "./types.ts";

/**
 * Wiring: read the script tag, resolve the identifiers the selected fields
 * need, and hand each detected view to extraction and transport. Detection,
 * extraction and transport know nothing about each other.
 */

export interface IdResolvers {
  tab?: (namespace: string) => string | undefined;
  visit?: (namespace: string) => Promise<string>;
}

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
  let pending: NavigationKind = "load";
  let last = "";
  let tab: string | undefined;
  let visit: string | undefined;

  // Live references, not copied values: a field reads the browser itself, so
  // removing a field removes the only code that touches that fact.
  const environment = (kind: NavigationKind): Env => ({
    kind,
    elapsed: performance.now(),
    location,
    document,
    screen,
    navigator,
    tab,
    visit,
  });

  function report(kind: NavigationKind): void {
    if (!ready) {
      // Ids are still being resolved; keep the latest view and send it once
      // they are, so a navigation during the election is not lost.
      pending = kind;
      return;
    }
    const current = environment(kind);
    const url = current.location.pathname + current.location.search;
    if (url === last) return;
    last = url;
    send(config.endpoint, extract(fields, current));
  }

  async function prepare(): Promise<void> {
    if (needsTab) tab = ids.tab?.(config.namespace);
    if (needsVisit) visit = await ids.visit?.(config.namespace);
    ready = true;
    report(pending);
  }

  function begin(): void {
    observeViews(report);
    void prepare();
  }

  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener("prerenderingchange", begin, { once: true });
  } else {
    begin();
  }
}
