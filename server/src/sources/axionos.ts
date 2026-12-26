import { buildRecord, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "axionaosp";
const ROM_NAME = "AxionOS";
const ROSTER =
  "https://github.com/AxionAOSP/official_devices/blob/main/api/downloads.json";

interface Device {
  codename?: unknown;
  name?: unknown;
  brand?: unknown;
  status?: unknown;
}

interface BuildEntry {
  codename?: unknown;
  buildDate?: unknown;
  buildKind?: unknown;
}

/**
 * `api/downloads.json` is generated from the project's device registry. It
 * carries one entry per device with its own `active`/`inactive` status; only
 * active devices are current official builds. The fetcher also stores each
 * active device's newest OTA document metadata (date and build kind).
 */
export function parseAxionOs(raw: string): NormalizedRomDevice[] {
  const parsed = JSON.parse(raw) as unknown;
  let data: { devices?: unknown };
  const builds = new Map<
    string,
    {
      buildDate: string;
      buildKind: "official" | "unofficial" | "unknown";
    }
  >();

  if (
    parsed &&
    typeof parsed === "object" &&
    typeof (parsed as { roster?: unknown }).roster === "string"
  ) {
    const snapshot = parsed as { roster: string; builds?: unknown };
    data = JSON.parse(snapshot.roster) as { devices?: unknown };
    for (const entry of Array.isArray(snapshot.builds) ? snapshot.builds : []) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as BuildEntry;
      if (
        typeof item.codename !== "string" ||
        typeof item.buildDate !== "string"
      ) {
        continue;
      }
      const buildKind =
        item.buildKind === "official" ||
        item.buildKind === "unofficial" ||
        item.buildKind === "unknown"
          ? item.buildKind
          : "unknown";
      builds.set(item.codename, {
        buildDate: item.buildDate,
        buildKind,
      });
    }
  } else {
    data = (parsed ?? {}) as { devices?: unknown };
  }

  const devices = Array.isArray(data.devices) ? data.devices : [];

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const entry of devices) {
    if (!entry || typeof entry !== "object") continue;
    const device = entry as Device;
    const codename = str(device.codename);
    if (!codename || seen.has(codename)) continue;
    const status = str(device.status);
    if (status !== "active") continue;
    seen.add(codename);

    const lifecycle = {
      status: "supported" as const,
      summary: "active",
      sourceUrl: ROSTER,
    };
    const build = builds.get(codename);

    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name: str(device.name),
        brand: str(device.brand),
        referenceUrl: `https://www.axionos.org/download/${codename}`,
        referenceKind: "derived",
        buildDate: build?.buildDate ?? null,
        buildKind: build?.buildKind ?? "unknown",
        lifecycle,
      }),
    );
  }

  return records;
}
