import { formatDate } from "@/lib/dates";
import { brandedDeviceName } from "@/lib/devices";
import type { DeviceOption, RomStatus, RomSummary } from "@/lib/types";

export interface RomFact {
  romId: string;
  romName: string;
  deviceCount: number;
  hardenedCount: number;
  relockCount: number;
  verifiedBootCount: number;
  latestBuild: string | null;
  statuses: Record<RomStatus, number>;
}

/** Any row with a build date: a `DeviceOption` or a `RomSupport`. */
export interface DatedBuild {
  build?: { date?: string | null } | null;
}

/** The newest non-null build date among rows, or null when none reports one. */
export function latestBuildDate(options: readonly DatedBuild[]): string | null {
  let latest: string | null = null;
  for (const option of options) {
    const date = option.build?.date ?? null;
    if (date && (latest === null || date > latest)) latest = date;
  }
  return latest;
}

/**
 * Aggregate the pair-level facts behind each ROM from the device–ROM options.
 * Counts describe the recorded rows, not an assessment of the projects.
 */
export function romFacts(
  options: readonly DeviceOption[],
): Map<string, RomFact> {
  const facts = new Map<string, RomFact & { devices: Set<string> }>();

  for (const option of options) {
    let entry = facts.get(option.romId);
    if (!entry) {
      entry = {
        romId: option.romId,
        romName: option.romName,
        deviceCount: 0,
        hardenedCount: 0,
        relockCount: 0,
        verifiedBootCount: 0,
        latestBuild: null,
        statuses: { active: 0, discontinued: 0, unknown: 0 },
        devices: new Set<string>(),
      };
      facts.set(option.romId, entry);
    }

    entry.devices.add(`${option.vendor}/${option.codename}`);
    entry.statuses[option.romStatus] += 1;
    if (option.hardened) entry.hardenedCount += 1;
    if (option.relock?.status === "supported") entry.relockCount += 1;
    if (option.verifiedBoot?.status === "supported") {
      entry.verifiedBootCount += 1;
    }
    const date = option.build?.date ?? null;
    if (date && (entry.latestBuild === null || date > entry.latestBuild)) {
      entry.latestBuild = date;
    }
  }

  const result = new Map<string, RomFact>();
  for (const [romId, entry] of facts) {
    const { devices, ...fact } = entry;
    result.set(romId, { ...fact, deviceCount: devices.size });
  }
  return result;
}

/** The display name for a device row, using the shared brand-aware helper. */
export function deviceDisplayName(device: {
  name: string | null;
  vendorName: string;
  codename: string;
}): string {
  return brandedDeviceName(device);
}

/**
 * Tablet candidates are inferred from the device name: the dataset has no
 * dedicated form-factor field. The caller states that caveat on the page.
 */
export const TABLET_NAME_PATTERN =
  /\b(tablet|tab|pad)\b|fire hd|fire max|nexus (7|9|10)\b/i;

export function isTabletName(name: string | null | undefined): boolean {
  return TABLET_NAME_PATTERN.test(name ?? "");
}

/** The normalized UI label for a pairing lifecycle status. */
export function lifecycleLabel(
  status: "supported" | "unsupported" | "unknown",
): string {
  return status === "unsupported" ? "legacy" : status;
}

/** A `YYYY-MM-DD` date taken from the dataset's generated timestamp. */
export function datasetDate(
  generatedAt: string | null | undefined,
): string | null {
  if (!generatedAt) return null;
  const date = generatedAt.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

/** `Data checked 27 Dec 2026` text for a root metadata timestamp. */
export function dataCheckedLabel(
  updatedAt: string | null | undefined,
): string | null {
  const date = datasetDate(updatedAt);
  return date ? `Data checked ${formatDate(date)}` : null;
}

/** The newest recorded device builds, one row per device, for link lists. */
export function recentDevices(
  options: readonly DeviceOption[],
  limit = 5,
): Array<{
  vendor: string;
  codename: string;
  name: string;
  date: string;
}> {
  const devices = new Map<
    string,
    { vendor: string; codename: string; name: string; date: string }
  >();
  for (const option of options) {
    const date = option.build?.date;
    if (!date) continue;
    const key = `${option.vendor}/${option.codename}`;
    const existing = devices.get(key);
    if (!existing || date > existing.date) {
      devices.set(key, {
        vendor: option.vendor,
        codename: option.codename,
        name: deviceDisplayName(option),
        date,
      });
    }
  }
  return [...devices.values()]
    .sort(
      (a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

/** ROMs ordered by device count descending, then name. */
export function topRomsByCoverage(
  roms: readonly RomSummary[],
  limit = 10,
): RomSummary[] {
  return [...roms]
    .filter((rom) => rom.deviceCount > 0)
    .sort(
      (a, b) => b.deviceCount - a.deviceCount || a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}
