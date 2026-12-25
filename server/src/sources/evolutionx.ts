import { buildRecord, isCitation, normalizeDate, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "evolutionx";
const ROM_NAME = "Evolution X";

// `evolution-x.org/device/<codename>` is the official per-device page for every
// device in the roster except `stone`, which has no page and falls back to its
// device-specific XDA thread.
const UNPUBLISHED = new Set(["stone"]);

/** The Evolution X fetcher stores one build object per device. */
export function parseEvolutionX(raw: string): NormalizedRomDevice[] {
  const devices = JSON.parse(raw) as unknown;
  if (!Array.isArray(devices)) return [];

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const device of devices) {
    if (!device || typeof device !== "object") continue;
    const entry = device as Record<string, unknown>;

    const codename = str(entry.codename);
    if (!codename || seen.has(codename)) continue;
    seen.add(codename);

    const fallback = str(entry.forum) ?? str(entry.download);
    const derived = !UNPUBLISHED.has(codename);
    const referenceUrl = derived
      ? `https://evolution-x.org/device/${codename}`
      : isCitation(fallback)
        ? fallback
        : null;
    const sourceUrl = str(entry.sourceUrl);
    const maintained = entry.currently_maintained;
    const lifecycle =
      typeof maintained === "boolean" && sourceUrl
        ? {
            status: maintained
              ? ("supported" as const)
              : ("unsupported" as const),
            summary: maintained
              ? "currently maintained"
              : "not currently maintained",
            sourceUrl,
          }
        : null;

    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name: str(entry.device),
        brand: str(entry.oem),
        referenceUrl,
        referenceKind: derived ? "derived" : "observed",
        buildDate: normalizeDate(entry.timestamp),
        lifecycle,
      }),
    );
  }

  return records;
}
