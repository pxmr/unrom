/*
 * track.ts — first-party pageview beacon. Built to `public/track.js` by
 * `npm run build:track`; the generated file is what ships, this is the source.
 *
 * A browser-level navigation observer, not part of the app. It watches the URL
 * (Navigation API where available, History API otherwise), so it keeps working
 * whatever the router does and can move to another site unchanged.
 *
 * Installed with a script tag:
 *
 *   <script defer src="/track.js"
 *           data-endpoint="/track" data-domains="unrom.com"></script>
 *
 * Attributes (all optional):
 *   data-endpoint   same-origin path that accepts the beacon (default "/track")
 *   data-domains    comma-separated hostnames allowed to report (default: any)
 *   data-namespace  storage key prefix (default "track")
 *
 * Storage: a random session id in sessionStorage, which lasts until the tab
 * closes. There is no persistent identifier and no cookie. A browser that
 * refuses storage (private mode, disabled) degrades to an in-memory id instead
 * of failing.
 *
 * Event: POST { v, session, url, title, referrer, screen, language }.
 * One per committed URL change; consecutive duplicate URLs are dropped. The
 * server owns validation, bots, forwarding and failure handling, so this file
 * stays a few kilobytes with no dependencies.
 */
(() => {
  const script = document.currentScript as HTMLScriptElement | null;
  if (!script) return;

  const endpoint = script.getAttribute("data-endpoint") || "/track";
  const domains = (script.getAttribute("data-domains") || "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
  const namespace = script.getAttribute("data-namespace") || "track";

  // Opt-out for previews and other hosts that happen to load the page.
  if (domains.length > 0 && !domains.includes(location.hostname)) return;

  function randomId(): string {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    if (typeof crypto === "undefined" || !crypto.getRandomValues) {
      return String(Math.random()).slice(2) + Date.now().toString(36);
    }
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    );
  }

  function store(area: Storage): (key: string) => string {
    const memory: Record<string, string> = {};
    return (key) => {
      try {
        let value = area.getItem(key);
        if (value) return value;
        value = randomId();
        area.setItem(key, value);
        return value;
      } catch {
        return (memory[key] ??= randomId());
      }
    };
  }

  // One id for the visit: with no persistent identifier there is nothing to
  // distinguish, and a tab is the closest thing the browser has to a session.
  const session = store(sessionStorage)(`${namespace}.session`);

  let last = "";

  function report(): void {
    const url = location.pathname + location.search;
    if (url === last) return;
    last = url;

    const body = JSON.stringify({
      v: 1,
      session,
      url,
      title: document.title,
      referrer: document.referrer,
      screen: `${screen.width}x${screen.height}`,
      language: navigator.language,
    });

    if (
      navigator.sendBeacon?.(
        endpoint,
        new Blob([body], { type: "application/json" }),
      )
    )
      return;
    void fetch(endpoint, {
      method: "POST",
      body,
      keepalive: true,
      headers: { "content-type": "application/json" },
    }).catch(() => {
      // A lost pageview is not worth retrying or surfacing.
    });
  }

  function observe(): void {
    const navigation = (window as Window & { navigation?: EventTarget })
      .navigation;
    if (navigation) {
      navigation.addEventListener("currententrychange", report);
    } else {
      const push = history.pushState.bind(history);
      const replace = history.replaceState.bind(history);
      history.pushState = (...args: Parameters<History["pushState"]>) => {
        push(...args);
        report();
      };
      history.replaceState = (...args: Parameters<History["replaceState"]>) => {
        replace(...args);
        report();
      };
      addEventListener("popstate", report);
    }
    report();
  }

  // A prerendered page reports once it becomes the active document, not while
  // it is still hidden behind the current one.
  const doc = document as Document & { prerendering?: boolean };
  if (doc.prerendering) {
    doc.addEventListener("prerenderingchange", observe, { once: true });
  } else {
    observe();
  }
})();
