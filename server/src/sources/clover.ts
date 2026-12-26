import { buildRecord, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "clover";
const ROM_NAME = "Clover";
const ROSTER =
  "https://github.com/The-Clover-Project/TheCloverProject.com/blob/main/data/devices.json";

const MONTHS: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  sept: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

export function parseCloverReleaseDate(value: string): string | null {
  const match = value.trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return null;
  const month = MONTHS[match[2]!.toLowerCase()];
  const day = Number(match[1]);
  if (!month || !Number.isInteger(day) || day < 1 || day > 31) return null;
  return `${match[3]}-${month}-${String(day).padStart(2, "0")}`;
}

interface CloverDevice {
  codename?: unknown;
  name?: unknown;
  brand?: unknown;
  status?: unknown;
}

interface ReleaseEntry {
  codename?: unknown;
  release?: unknown;
}

export function parseClover(raw: string): NormalizedRomDevice[] {
  const parsed = JSON.parse(raw) as unknown;
  let data: unknown = parsed;
  const releases = new Map<string, string>();

  if (
    parsed &&
    typeof parsed === "object" &&
    typeof (parsed as { roster?: unknown }).roster === "string"
  ) {
    const snapshot = parsed as { roster: string; releases?: unknown };
    data = JSON.parse(snapshot.roster) as unknown;
    for (const entry of Array.isArray(snapshot.releases)
      ? snapshot.releases
      : []) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as ReleaseEntry;
      if (
        typeof item.codename === "string" &&
        typeof item.release === "string"
      ) {
        releases.set(item.codename, item.release);
      }
    }
  }

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const entry of Array.isArray(data) ? data : []) {
    if (!entry || typeof entry !== "object") continue;
    const device = entry as CloverDevice;
    const rawCodename = str(device.codename);
    if (!rawCodename) continue;
    // The roster spells this device `Asteroids`, but the site's route is
    // lowercase: the capitalized URL 404s and the reference check dropped it.
    const codename = rawCodename === "Asteroids" ? "asteroids" : rawCodename;
    if (seen.has(codename)) continue;
    seen.add(codename);

    const status = str(device.status)?.toLowerCase();
    const lifecycle =
      status === "stable"
        ? {
            status: "supported" as const,
            summary: "Stable",
            sourceUrl: ROSTER,
          }
        : status === "discontinued"
          ? {
              status: "unsupported" as const,
              summary: "Discontinued",
              sourceUrl: ROSTER,
            }
          : null;
    const release = releases.get(rawCodename) ?? releases.get(codename);

    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name: str(device.name),
        brand: str(device.brand),
        referenceUrl: `https://thecloverproject.com/download/${codename}`,
        referenceKind: "derived",
        buildDate: release ? parseCloverReleaseDate(release) : null,
        lifecycle,
      }),
    );
  }

  return records;
}
