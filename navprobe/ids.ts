// Identifier fields. This module is imported only when the build selects
// `tab` or `visit`, so a build without identifiers contains neither code.
//
// Neither identifier is ever stored: `tab` is a random value for the current
// document, and `visit` lives in memory and is shared with the origin's other
// open pages through BroadcastChannel. A visit therefore lasts as long as at
// least one page holding it is alive; reloading the only open page starts a
// new one. Nothing is written to localStorage or sessionStorage, which keeps
// the beacon outside the "storage on terminal equipment" consent rule.

const ELECTION_MS = 80;

/** Random per document. No persistence, so a reload is a new document. */
export function resolveTab(): string {
  return mint();
}

export function resolveVisit(namespace: string): Promise<string> {
  const shared = channel(namespace);
  let candidate = mint();
  if (!shared) return Promise.resolve(candidate);

  return new Promise((resolve) => {
    let settled = false;
    let answer: (event: MessageEvent) => void = () => {};

    const finish = (id: string, announce: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      shared.removeEventListener("message", onMessage);
      shared.removeEventListener("message", answer);
      hold(shared, id);
      if (announce) shared.postMessage({ type: "have", visit: id });
      resolve(id);
    };

    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; visit?: unknown };
      if (typeof data?.visit !== "string") return;
      if (data.type === "have") finish(data.visit, false);
      // Tabs that have not settled yet announce their candidate; everyone
      // keeps the lowest, so simultaneous openers agree on one id.
      else if (data.type === "candidate" && data.visit < candidate)
        candidate = data.visit;
    };

    answer = (event: MessageEvent) => {
      if (settled) return;
      const data = event.data as { type?: string };
      if (data?.type === "who")
        shared.postMessage({ type: "candidate", visit: candidate });
    };

    const timer = setTimeout(() => finish(candidate, true), ELECTION_MS);

    shared.addEventListener("message", onMessage);
    shared.addEventListener("message", answer);
    shared.postMessage({ type: "who" });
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

/** Answer later pages so they adopt this visit instead of electing one. */
function hold(shared: BroadcastChannel, id: string): void {
  if (answering) return;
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
