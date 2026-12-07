// Identifier fields. This module is imported only when the build selects
// `tab` or `visit`, so a build without identifiers contains no storage or
// BroadcastChannel code at all.
//
// `tab` is random per document. `visit` is random per visit and shared with
// every open tab of the origin: a tab adopts an existing visit through
// BroadcastChannel, or mints one. Nothing persists after the last tab closes,
// so there is no timer and no persistent identifier.

const VISIT_TIMEOUT_MS = 60;

export function resolveTab(namespace: string): string | undefined {
  const area = safeSession();
  if (!area) return undefined;
  const key = `${namespace}.tab`;
  const existing = read(area, key);
  if (existing) return existing;
  const id = mint();
  write(area, key, id);
  return id;
}

export function resolveVisit(namespace: string): Promise<string> {
  const area = safeSession();
  const key = `${namespace}.visit`;
  const stored = area ? read(area, key) : undefined;
  if (stored) {
    hold(namespace, stored);
    return Promise.resolve(stored);
  }

  const shared = channel(namespace);
  if (!shared) {
    const id = mint();
    if (area) write(area, key, id);
    return Promise.resolve(id);
  }

  return ask(shared).then((existing) => {
    const id = existing ?? mint();
    if (area) write(area, key, id);
    hold(namespace, id);
    return id;
  });
}

let attempted = false;
let shared: BroadcastChannel | null = null;
let answering = false;

/** One channel per document, created lazily and kept for the page's lifetime. */
function channel(namespace: string): BroadcastChannel | undefined {
  if (attempted) return shared ?? undefined;
  attempted = true;
  if (typeof BroadcastChannel === "undefined") return undefined;
  try {
    shared = new BroadcastChannel(`${namespace}.visit`);
  } catch {
    shared = null;
  }
  return shared ?? undefined;
}

function ask(shared: BroadcastChannel): Promise<string | undefined> {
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
    shared.postMessage({ type: "who" });
  });
}

/** Answer later tabs so they adopt this visit instead of minting one. */
function hold(namespace: string, id: string): void {
  const shared = channel(namespace);
  if (!shared || answering) return;
  answering = true;
  shared.addEventListener("message", (event: MessageEvent) => {
    const data = event.data as { type?: string };
    if (data?.type === "who") shared.postMessage({ type: "have", visit: id });
  });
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
