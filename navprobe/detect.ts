import type { NavigationKind } from "./types.ts";

/**
 * When a view happened. Reports the browser's own navigation vocabulary and
 * nothing else: no fields, no ids, no transport, no deduplication.
 */
export function observeViews(report: (kind: NavigationKind) => void): void {
  report(initialKind());

  if (window.navigation) {
    window.navigation.addEventListener("currententrychange", (event) => {
      report(event.navigationType ?? "push");
    });
  } else {
    const push = history.pushState.bind(history);
    const replace = history.replaceState.bind(history);
    history.pushState = (...args: Parameters<History["pushState"]>) => {
      push(...args);
      report("push");
    };
    history.replaceState = (...args: Parameters<History["replaceState"]>) => {
      replace(...args);
      report("replace");
    };
    addEventListener("popstate", () => report("traverse"));
  }

  // A back-forward cache restore is a new view of an old document.
  addEventListener("pageshow", (event) => {
    if ((event as PageTransitionEvent).persisted) report("restore");
  });
}

/** How the current document was reached, from the performance entry. */
export function initialKind(): NavigationKind {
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
