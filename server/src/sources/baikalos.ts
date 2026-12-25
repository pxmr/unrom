import {
  buildRecord,
  normalizeBuildKind,
  normalizeDate,
  str,
} from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "baikalos";
const ROM_NAME = "BaikalOS";
const REPO = "https://github.com/BaikalOS/android_vendor_BaikalOTA/blob/13.0";

interface Build {
  device?: unknown;
  oem?: unknown;
  timestamp?: unknown;
  buildtype?: unknown;
}

interface SnapshotFile {
  path?: unknown;
  device?: unknown;
}

/**
 * The OTA repository holds one JSON document per device at its root. Each
 * document keeps a build history; the newest timestamp names the device and
 * dates the build. The project's own `buildtype` supplies official/unofficial;
 * an unrecognised value stays unknown.
 */
export function parseBaikalOS(raw: string): NormalizedRomDevice[] {
  const snapshot = JSON.parse(raw) as { files?: unknown };
  const files = Array.isArray(snapshot.files) ? snapshot.files : [];

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const file of files) {
    if (typeof file !== "object" || file === null) continue;
    const entry = file as SnapshotFile;
    const path = typeof entry.path === "string" ? entry.path : null;
    if (!path || !/^[A-Za-z0-9_-]+\.json$/.test(path)) continue;
    const codename = path.replace(/\.json$/i, "");
    if (!codename || seen.has(codename)) continue;

    const payload = entry.device as { response?: unknown } | undefined;
    const builds = Array.isArray(payload?.response)
      ? (payload.response as Build[])
      : [];
    if (builds.length === 0) continue;

    const newest = builds.reduce((best, build) => {
      const a = Number(build.timestamp) || 0;
      const b = Number(best.timestamp) || 0;
      return a > b ? build : best;
    });

    seen.add(codename);
    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name: str(newest.device),
        brand: str(newest.oem),
        referenceUrl: `${REPO}/${path}`,
        buildDate: normalizeDate(newest.timestamp),
        buildKind: normalizeBuildKind(newest.buildtype),
      }),
    );
  }

  return records;
}
