import { buildRecord, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "sparkos";
const ROM_NAME = "SparkOS";

const REFERENCE = "https://spark-os.tech/download";

const MONTHS: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
};

export function parseSparkReleaseDate(value: string): string | null {
  const match = value.trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return null;
  const month = MONTHS[match[2]!.toLowerCase()];
  const day = Number(match[1]);
  if (!month || !Number.isInteger(day) || day < 1 || day > 31) return null;
  return `${match[3]}-${month}-${String(day).padStart(2, "0")}`;
}

interface NextData {
  props?: {
    pageProps?: {
      devices?: unknown;
    };
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface ReleaseEntry {
  codename?: unknown;
  release?: unknown;
}

/** The download page embeds its roster as the Next.js `__NEXT_DATA__` JSON. */
export function parseSparkOS(raw: string): NormalizedRomDevice[] {
  let page = raw;
  const releases = new Map<string, string>();

  if (raw.trimStart().startsWith("{")) {
    const snapshot = JSON.parse(raw) as { page?: unknown; releases?: unknown };
    if (typeof snapshot.page !== "string") return [];
    page = snapshot.page;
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

  const script = page.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!script) return [];

  const data = JSON.parse(script[1]!) as NextData;
  const devices = data.props?.pageProps?.devices;
  if (!Array.isArray(devices)) return [];

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const entry of devices) {
    if (!isObject(entry)) continue;
    if (entry.active === false) continue;

    const codename = str(entry.codename);
    if (!codename || seen.has(codename)) continue;
    seen.add(codename);

    const release = releases.get(codename);
    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name: str(entry.model),
        brand: str(entry.vendor),
        referenceUrl: REFERENCE,
        buildDate: release ? parseSparkReleaseDate(release) : null,
        lifecycle:
          entry.active === true
            ? {
                status: "supported",
                summary: "active",
                sourceUrl: REFERENCE,
              }
            : null,
      }),
    );
  }

  return records;
}
