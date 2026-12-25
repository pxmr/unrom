import { androidVersionFromName, buildRecord, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "pixelexperience";
const ROM_NAME = "PixelExperience";
const ROSTER =
  "https://github.com/PixelExperience/official_devices/blob/master/devices.json";

interface VersionEntry {
  version_code?: unknown;
  deprecated?: unknown;
}

interface RawDevice {
  codename?: unknown;
  name?: unknown;
  brand?: unknown;
  supported_versions?: unknown;
}

function versionsOf(device: RawDevice): VersionEntry[] {
  return Array.isArray(device.supported_versions)
    ? device.supported_versions.filter(
        (entry): entry is VersionEntry => !!entry && typeof entry === "object",
      )
    : [];
}

function latestAndroidVersion(versions: VersionEntry[]): string | null {
  let latest: string | null = null;
  for (const version of versions) {
    const parsed = androidVersionFromName(version.version_code);
    if (parsed && (!latest || Number(parsed) > Number(latest))) {
      latest = parsed;
    }
  }
  return latest;
}

/**
 * PixelExperience's official devices file lists every supported version per
 * device, with `deprecated` flags. The newest listed version is the pair's
 * Android version; the deprecation flags are the project's lifecycle wording.
 */
export function parsePixelExperience(raw: string): NormalizedRomDevice[] {
  const data = JSON.parse(raw) as unknown;
  if (!Array.isArray(data)) return [];

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const entry of data) {
    if (!entry || typeof entry !== "object") continue;
    const device = entry as RawDevice;
    const codename = str(device.codename);
    if (!codename || seen.has(codename)) continue;
    seen.add(codename);

    const versions = versionsOf(device);
    const flags = versions
      .map((version) => version.deprecated)
      .filter((flag): flag is boolean => typeof flag === "boolean");
    const lifecycle =
      flags.length > 0
        ? flags.every((flag) => flag)
          ? {
              status: "unsupported" as const,
              summary: "all listed versions are deprecated",
              sourceUrl: ROSTER,
            }
          : flags.some((flag) => !flag)
            ? {
                status: "supported" as const,
                summary: "at least one listed version is not deprecated",
                sourceUrl: ROSTER,
              }
            : null
        : null;

    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name: str(device.name),
        brand: str(device.brand),
        referenceUrl: `https://download.pixelexperience.org/${codename}`,
        referenceKind: "derived",
        androidVersion: latestAndroidVersion(versions),
        lifecycle,
      }),
    );
  }

  return records;
}
