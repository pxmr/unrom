/**
 * How an event leaves the browser: one JSON body, `sendBeacon` with a
 * keepalive `fetch` fallback, failures swallowed. A lost pageview is not worth
 * retrying or surfacing.
 */
export function send(endpoint: string, payload: unknown): void {
  const body = JSON.stringify(payload);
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
  }).catch(() => {});
}
