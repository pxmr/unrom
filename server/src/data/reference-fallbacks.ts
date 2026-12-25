/**
 * Curated replacements for derived citations that have died. When a project
 * removes a per-device folder, its own device index still names the device and
 * is the durable citation to keep; the dead URL itself stays in the raw
 * snapshot and in the reference overrides, so the replacement is auditable.
 */
export const DEAD_REFERENCE_FALLBACKS: Record<string, string> = {
  "https://sourceforge.net/projects/derpfest/files/olivewood/":
    "https://derpfest.org/devices-index.json",
};

export function referenceFallbackFor(url: string): string | null {
  return DEAD_REFERENCE_FALLBACKS[url] ?? null;
}
