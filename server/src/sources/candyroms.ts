import {
  androidVersionFromName,
  buildRecord,
  normalizeDate,
  normalizeBuildKind,
  str,
} from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "candyroms";
const ROM_NAME = "CandyRoms";

// The roster file the snapshot comes from is the project's own published list,
// and it is the fallback citation when a build has no folder worth opening.
const ROSTER_URL =
  "https://github.com/CandyRoms/official_devices/blob/c11/devices.json";

interface RawCandyDevice {
  codename?: unknown;
  device_name?: unknown;
  url?: unknown;
  datetime?: unknown;
  romtype?: unknown;
  version?: unknown;
}

/**
 * The SourceForge folder a build came from. The roster nests the device under
 * its release channel (`files/Official/eleven/<codename>/`), so the codename
 * segment marks the end of the device folder; the folder is the project's own
 * page for that device, while the artifact URL is a download nobody can read.
 */
function sourceForgeFolder(
  url: string | null,
  codename: string,
): string | null {
  if (!url) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.hostname.toLowerCase() !== "sourceforge.net") return null;

  const segments = parsed.pathname.split("/").filter(Boolean);
  const files = segments.indexOf("files");
  if (files === -1) return null;

  const device = segments.findIndex(
    (segment, index) =>
      index > files && segment.toLowerCase() === codename.toLowerCase(),
  );
  if (device === -1) return null;

  return `https://sourceforge.net/${segments.slice(0, device + 1).join("/")}/`;
}

/**
 * CandyRoms publishes a build roster, not a support list: every entry names a
 * device with the build file it shipped. The roster also carries `xda_thread`,
 * but the c11 snapshot spells two of those URLs in a form XDA answers with 404
 * (`…-4247413` instead of `….4247413/`), and a citation that cannot be opened
 * is worse than one the project keeps itself. The build folder is derivable
 * from the artifact URL, so it is cited as derived and the reference gate
 * probes it; a build outside SourceForge falls back to the roster.
 */
export function parseCandyRoms(raw: string): NormalizedRomDevice[] {
  const data: unknown = JSON.parse(raw);
  const entries = Array.isArray(data) ? data : [];

  const records: NormalizedRomDevice[] = [];
  const byCodename = new Map<string, NormalizedRomDevice>();

  for (const entry of entries) {
    if (typeof entry !== "object" || entry === null) continue;
    const device = entry as RawCandyDevice;

    const codename = str(device.codename);
    if (!codename) continue;

    const buildDate = normalizeDate(device.datetime);
    const buildKind = normalizeBuildKind(device.romtype);
    const androidVersion = androidVersionFromName(device.version);
    const existing = byCodename.get(codename);
    // The roster can list one device twice; the newest build describes it.
    if (existing) {
      if (
        buildDate &&
        (!existing.buildDate || buildDate > existing.buildDate)
      ) {
        existing.buildDate = buildDate;
        existing.buildKind = buildKind;
        existing.androidVersion = androidVersion;
      }
      continue;
    }

    const folder = sourceForgeFolder(str(device.url), codename);
    const record = buildRecord({
      romId: ROM_ID,
      romName: ROM_NAME,
      codename,
      name: str(device.device_name),
      referenceUrl: folder ?? ROSTER_URL,
      // The folder is built from the artifact URL, so it is a guess until the
      // reference gate confirms it. The roster is the file the fetcher read.
      referenceKind: folder ? "derived" : "observed",
      buildDate,
      buildKind,
      androidVersion,
    });

    byCodename.set(codename, record);
    records.push(record);
  }

  return records;
}
