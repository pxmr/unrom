import { expandCodename } from "../data/identity.ts";
import { buildRecord, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "projectinfinityx";
const ROM_NAME = "Project Infinity X";

interface Device {
  codename?: unknown;
  devicemodel?: unknown;
}

interface BuildEntry {
  codename?: unknown;
  buildDate?: unknown;
  androidVersion?: unknown;
}

export function parseProjectInfinityX(raw: string): NormalizedRomDevice[] {
  const parsed = JSON.parse(raw) as unknown;
  let devices: unknown[] = [];
  const builds = new Map<
    string,
    { buildDate: string; androidVersion: string }
  >();

  if (
    parsed &&
    typeof parsed === "object" &&
    Array.isArray((parsed as { devices?: unknown }).devices)
  ) {
    const snapshot = parsed as { devices: unknown[]; builds?: unknown };
    devices = snapshot.devices;
    for (const entry of Array.isArray(snapshot.builds) ? snapshot.builds : []) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as BuildEntry;
      if (
        typeof item.codename !== "string" ||
        typeof item.buildDate !== "string" ||
        typeof item.androidVersion !== "string"
      ) {
        continue;
      }
      builds.set(item.codename, {
        buildDate: item.buildDate,
        androidVersion: item.androidVersion,
      });
    }
  } else if (Array.isArray(parsed)) {
    devices = parsed;
  }

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const entry of devices) {
    if (!entry || typeof entry !== "object") continue;
    const device = entry as Device;
    const rawCodename = str(device.codename);
    if (!rawCodename) continue;
    const parts = expandCodename(rawCodename);
    const build =
      builds.get(rawCodename) ?? builds.get(parts[0] ?? rawCodename);

    for (const codename of parts) {
      if (!codename || seen.has(codename)) continue;
      seen.add(codename);

      records.push(
        buildRecord({
          romId: ROM_ID,
          romName: ROM_NAME,
          codename,
          name: str(device.devicemodel),
          referenceUrl: `https://projectinfinity-x.com/downloads/${codename}`,
          referenceKind: "derived",
          buildDate: build?.buildDate ?? null,
          androidVersion: build?.androidVersion ?? null,
        }),
      );
    }
  }

  return records;
}
