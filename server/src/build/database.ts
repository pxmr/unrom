import { rmSync } from "node:fs";
import { createHash } from "node:crypto";

import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";

import type { BootloaderPolicy, DeviceBootloaderUnlock } from "@unrom/contract";

import { BOOTLOADER_POLICIES } from "../data/bootloader.ts";
import {
  CANONICAL_CODENAMES,
  DECLARED_GROUPS,
  UNKNOWN_VENDOR,
  VERIFIED_GROUPS,
  canonicalCodename,
  expandCodename,
  isExcludedCodename,
  isValidCodename,
  vendorForBrand,
  vendorForCodename,
  vendorForName,
  vendorName,
} from "../data/identity.ts";
import {
  DEVICE_NAMES,
  curatedEntriesForCodename,
  deviceNames,
} from "../data/registry.ts";
import {
  isBlockedHost,
  type BlockedHost,
} from "../data/reference-blocklist.ts";
import { referenceFallbackFor } from "../data/reference-fallbacks.ts";
import type { RosterUpdatesSnapshot } from "../data/roster-repos.ts";
import { RELOCK_RULES, relockFor } from "../data/relock.ts";
import { VERIFIED_BOOT_RULES, verifiedBootFor } from "../data/verified-boot.ts";
import { ROM_SOURCE_URLS } from "../data/rom-sources.ts";
import { ROMS } from "../data/roms.ts";
import type { RomCatalogEntry } from "../data/roms.ts";
import { matchVendorSupportForNames } from "../data/vendor-support.ts";
import type { VendorSupportSnapshot } from "../data/vendor-support.ts";
import type { SourceHealthEntry } from "../ingest/health.ts";
import { generateDdl } from "../db/ddl.ts";
import {
  aliases,
  bootloaderPolicies,
  deviceVariants,
  devices,
  meta,
  registry,
  romDevices,
  roms,
} from "../db/schema.ts";
import type { NormalizedRomDevice } from "../normalized.ts";
import { hostOf } from "./probe.ts";

export interface DeviceSeed {
  vendor: string;
  codename: string;
  names: string[];
}

/** A source record that produced a device with no vendor. Provenance for the
 * build audit, so a failure names the roster and the brand to map. */
export interface UnattributedRecord {
  romId: string;
  codename: string;
  brand: string | null;
  name: string | null;
}

export interface BuildResult {
  romCount: number;
  deviceCount: number;
  catalogCount: number;
  edgeCount: number;
  registryCount: number;
  registryReport: RegistryReport;
  aliases: Alias[];
  unattributed: UnattributedRecord[];
  generatedAt: string;
}

export interface RegistryNameSource {
  name: string;
  romIds: string[];
}

export interface RegistryCandidate {
  vendor: string;
  vendorName: string;
  codename: string;
  /** The name the dataset currently falls back to, if any. */
  name: string | null;
  /** Distinct names reported by sources, most-cited first. */
  sources: RegistryNameSource[];
  conflict: boolean;
  /** A name that is unlikely to be a usable model name. */
  suspicious: boolean;
  issues: string[];
}

export interface RegistryCoverage {
  vendor: string;
  vendorName: string;
  curated: number;
  sourceNamed: number;
  unnamed: number;
}

/** A curated entry that does not list every model a source reports. */
export interface RegistryNameGap {
  vendor: string;
  vendorName: string;
  codename: string;
  /** Canonical names recorded in the registry. */
  curated: string[];
  /** Names sources report for the same codename that the entry omits. */
  observed: string[];
}

export interface RegistryReport {
  summary: {
    devices: number;
    registryEntries: number;
    curated: number;
    sourceNamed: number;
    unnamed: number;
    conflicts: number;
    suspicious: number;
    nameGaps: number;
  };
  candidates: RegistryCandidate[];
  conflicts: RegistryCandidate[];
  nameGaps: RegistryNameGap[];
  coverage: RegistryCoverage[];
}

interface Device {
  vendor: string;
  codename: string;
  name: string | null;
  names: string[] | null;
  bootloaderUnlock: DeviceBootloaderUnlock | null;
}

const UNLOCK_RANK: Record<DeviceBootloaderUnlock["status"], number> = {
  unknown: 0,
  conditional: 1,
  supported: 2,
  unsupported: 3,
};

interface Edge {
  romId: string;
  vendor: string;
  codename: string;
  referenceUrl: string | null;
  referenceKind: "observed" | "derived";
  // The main codename whose build covers this device, when the source grouped
  // it with a variant (e.g. a `sweetin` edge reported under `sweet`).
  reportedCodename: string | null;
  // Newest build the source lists for this device, `YYYY-MM-DD`.
  buildDate: string | null;
  securityPatch: string | null;
  androidVersion: string | null;
  // The source's own official/unofficial statement about the newest build.
  buildKind: "official" | "unofficial" | "unknown";
  // "supported" | "unsupported" | "unknown" | null. From the source's device
  // page, or from `data/relock.ts` when it covers the whole ROM.
  relockStatus: string | null;
  relockSummary: string | null;
  relockSourceUrl: string | null;
  relockVerifiedAt: string | null;
  relockScope: "rom" | "device" | null;
  // "supported" | "unsupported" | "unknown" | null, from
  // `data/verified-boot.ts` when a project statement covers the pair.
  verifiedBootStatus: string | null;
  verifiedBootSummary: string | null;
  verifiedBootSourceUrl: string | null;
  verifiedBootVerifiedAt: string | null;
  verifiedBootScope: "rom" | "device" | null;
  // "supported" | "unsupported" | "unknown" | null. From the source's own
  // per-device lifecycle statement (e.g. /e/OS's legacy note).
  lifecycleStatus: string | null;
  lifecycleSummary: string | null;
  lifecycleSourceUrl: string | null;
}

interface Alias {
  vendor: string;
  alias: string;
  codename: string;
}

interface RegistryRow {
  vendor: string;
  codename: string;
  name: string;
  names: string;
  confidence: string;
  sources: string;
}

interface Coverage {
  vendor: string;
  codename: string;
  variantCodename: string;
  source: "declared" | "verified";
  evidence: string;
}

interface Prepared {
  record: NormalizedRomDevice;
  part: string;
  canonical: string;
  vendor: string | null;
}

function soleVendor(vendors: Set<string> | undefined): string | null {
  return vendors && vendors.size === 1 ? [...vendors][0] : null;
}

// A stable digest of the dataset, independent of row insertion order and build
// time. Consumers can use it to detect a content change without diffing.
function contentHash(
  romMap: Map<string, RomCatalogEntry>,
  deviceMap: Map<string, Device>,
  edges: Edge[],
  coverage: Coverage[],
  registryRows: RegistryRow[],
  aliasRows: Alias[],
  policies: readonly BootloaderPolicy[],
  rosterUpdates: RosterUpdatesSnapshot | null,
): string {
  const hash = createHash("sha256");
  const key = (vendor: string, codename: string) => `${vendor}\0${codename}`;

  for (const [id, rom] of [...romMap].sort(([a], [b]) => a.localeCompare(b))) {
    const update = rosterUpdates?.entries[id];
    hash.update(
      `r\0${id}\0${rom.name}\0${rom.status}\0${rom.tagline ?? ""}\0${ROM_SOURCE_URLS[id] ?? ""}\0${update?.updatedAt ?? ""}\0${update?.url ?? ""}\n`,
    );
  }
  for (const device of [...deviceMap.values()].sort((a, b) =>
    key(a.vendor, a.codename).localeCompare(key(b.vendor, b.codename)),
  )) {
    hash.update(
      `d\0${device.vendor}\0${device.codename}\0${device.name ?? ""}\0${(device.names ?? []).join("|")}\0${device.bootloaderUnlock ? JSON.stringify(device.bootloaderUnlock) : ""}\n`,
    );
  }
  for (const edge of [...edges].sort((a, b) =>
    `${a.romId}\0${key(a.vendor, a.codename)}`.localeCompare(
      `${b.romId}\0${key(b.vendor, b.codename)}`,
    ),
  )) {
    hash.update(
      `e\0${edge.romId}\0${edge.vendor}\0${edge.codename}\0${edge.referenceUrl ?? ""}\0${edge.referenceKind}\0${edge.reportedCodename ?? ""}\0${edge.buildDate ?? ""}\0${edge.securityPatch ?? ""}\0${edge.androidVersion ?? ""}\0${edge.buildKind}\0${edge.relockStatus ?? ""}\0${edge.relockSummary ?? ""}\0${edge.relockSourceUrl ?? ""}\0${edge.relockVerifiedAt ?? ""}\0${edge.relockScope ?? ""}\0${edge.verifiedBootStatus ?? ""}\0${edge.verifiedBootSummary ?? ""}\0${edge.verifiedBootSourceUrl ?? ""}\0${edge.verifiedBootVerifiedAt ?? ""}\0${edge.verifiedBootScope ?? ""}\0${edge.lifecycleStatus ?? ""}\0${edge.lifecycleSummary ?? ""}\0${edge.lifecycleSourceUrl ?? ""}\n`,
    );
  }
  for (const alias of [...aliasRows].sort((a, b) =>
    key(a.vendor, a.alias).localeCompare(key(b.vendor, b.alias)),
  )) {
    hash.update(`a\0${alias.vendor}\0${alias.alias}\0${alias.codename}\n`);
  }
  for (const row of [...registryRows].sort((a, b) =>
    key(a.vendor, a.codename).localeCompare(key(b.vendor, b.codename)),
  )) {
    hash.update(
      `n\0${row.vendor}\0${row.codename}\0${row.name}\0${row.names}\0${row.confidence}\0${row.sources}\n`,
    );
  }
  for (const row of [...coverage].sort((a, b) =>
    key(a.vendor, `${a.codename}\0${a.variantCodename}`).localeCompare(
      key(b.vendor, `${b.codename}\0${b.variantCodename}`),
    ),
  )) {
    hash.update(
      `v\0${row.vendor}\0${row.codename}\0${row.variantCodename}\0${row.source}\0${row.evidence}\n`,
    );
  }
  for (const policy of [...policies].sort((a, b) =>
    a.vendor.localeCompare(b.vendor),
  )) {
    hash.update(
      `b\0${policy.vendor}\0${policy.status}\0${policy.scope}\0${policy.summary}\0${policy.conditions.join("|")}\0${policy.sourceUrl}\0${policy.verifiedAt}\n`,
    );
  }
  // Relock and verified-boot statements are curated code, not rows, but they
  // change the exported mappings, so they belong in the digest.
  for (const rule of [...RELOCK_RULES].sort((a, b) =>
    `${a.romId}\0${a.scope}`.localeCompare(`${b.romId}\0${b.scope}`),
  )) {
    hash.update(
      `l\0${rule.romId}\0${rule.scope}\0${rule.vendor ?? ""}\0${rule.codename ?? ""}\0${rule.status}\0${rule.summary}\0${rule.sourceUrl}\0${rule.verifiedAt}\n`,
    );
  }
  for (const rule of [...VERIFIED_BOOT_RULES].sort((a, b) =>
    `${a.romId}\0${a.scope}`.localeCompare(`${b.romId}\0${b.scope}`),
  )) {
    hash.update(
      `v\0${rule.romId}\0${rule.scope}\0${rule.vendor ?? ""}\0${rule.codename ?? ""}\0${rule.status}\0${rule.summary}\0${rule.sourceUrl}\0${rule.verifiedAt}\n`,
    );
  }

  return hash.digest("hex").slice(0, 16);
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Letters and digits only, so "Nexus 7(2013)" and "Nexus 7 (2013)" agree. */
function comparableName(value: string | null): string {
  return (value ?? "").replace(/[^a-z0-9]+/gi, "").toLowerCase();
}

/**
 * The model name without a trailing variant qualifier, so "Nexus 9" agrees with
 * "Nexus 9 (Wi-Fi)" and "Nexus 7 (2013)" with "Nexus 7 (2013, LTE)".
 */
function baseName(value: string | null): string {
  return comparableName((value ?? "").replace(/\([^)]*\)/g, " "));
}

/**
 * The vendor the registry assigns to a codename when the source's model name is
 * one of the curated names for it. Only an exact model match counts: a codename
 * shared by two devices keeps the vendor its source reported.
 */
function curatedVendorForName(
  codename: string,
  name: string | null,
): string | null {
  const key = comparableName(name);
  if (!key) return null;
  const matches = curatedEntriesForCodename(codename).filter((entry) =>
    entry.names.some((entryName) => comparableName(entryName) === key),
  );
  return matches.length === 1 ? matches[0].vendor : null;
}

// How well the source rosters back a curated entry's names.
function registryProvenance(
  names: string[],
  sourceNames: Map<string, Set<string>> | undefined,
): { confidence: string; sources: string[] } {
  if (!sourceNames || sourceNames.size === 0) {
    return { confidence: "unverified", sources: [] };
  }

  const curated = new Set(names.map(normalizeName));
  const romIds = new Set<string>();
  let displayMatch = false;

  for (const [sourceName, ids] of sourceNames) {
    if (curated.has(normalizeName(sourceName))) {
      for (const romId of ids) romIds.add(romId);
    }
    if (names[0] && normalizeName(sourceName) === normalizeName(names[0])) {
      displayMatch = true;
    }
  }

  const sources = [...romIds].sort();
  if (sources.length === 0) return { confidence: "manual", sources };
  if (displayMatch && sources.length >= 2) {
    return { confidence: "verified", sources };
  }
  return { confidence: "inferred", sources };
}

// Source names per device: key → exact name → ROM ids that reported it.
type SourceNames = Map<string, Map<string, Set<string>>>;

// Names that pass a uniqueness check can still be useless (e.g. a source
// reporting a Fairphone's name as "2"). Flag them for human review instead of
// offering them as ready-to-paste.
function nameIssues(name: string, codename: string): string[] {
  const normalized = (value: string) =>
    value.trim().replace(/\s+/g, " ").toLowerCase();
  const issues: string[] = [];
  if (!/\p{L}/u.test(name)) issues.push("no model words");
  if (name.replace(/\s+/g, "").length <= 2) issues.push("too short");
  if (normalized(name) === normalized(codename)) {
    issues.push("same as codename");
  }
  return issues;
}

function buildRegistryReport(
  deviceMap: Map<string, Device>,
  sourceNames: SourceNames,
  catalogKeys: ReadonlySet<string> = new Set(),
  variantNames: SourceNames = new Map(),
): RegistryReport {
  const normalized = (value: string) =>
    value.trim().replace(/\s+/g, " ").toLowerCase();

  const candidates: RegistryCandidate[] = [];
  const nameGaps: RegistryNameGap[] = [];
  const coverage = new Map<string, RegistryCoverage>();

  for (const device of deviceMap.values()) {
    const key = `${device.vendor}\0${device.codename}`;
    const curated = deviceNames(device.vendor, device.codename) !== null;
    const names = sourceNames.get(key);

    const row = coverage.get(device.vendor) ?? {
      vendor: device.vendor,
      vendorName: vendorName(device.vendor),
      curated: 0,
      sourceNamed: 0,
      unnamed: 0,
    };
    if (curated) {
      row.curated++;
    } else if (names && names.size > 0) {
      row.sourceNamed++;
    } else {
      row.unnamed++;
    }
    coverage.set(device.vendor, row);

    if (curated && names && names.size > 0) {
      // Only variant evidence is actionable: a source that explicitly reported
      // several models for one codename. Cross-ROM spelling differences are
      // curation noise, not missing models.
      const variants = variantNames.get(key);
      if (variants && variants.size > 0) {
        const curatedNames = deviceNames(device.vendor, device.codename) ?? [];
        // Compare loosely: punctuation, spacing and word order differ between
        // sources ("Nexus 7 2013 (LTE)" vs "Nexus 7 (2013, LTE)").
        const loose = (value: string) =>
          value
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
        const compact = (value: string) =>
          value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
        const tokens = (value: string) =>
          new Set(loose(value).split(" ").filter(Boolean));
        const known = curatedNames.map((name) => ({
          loose: loose(name),
          compact: compact(name),
          tokens: tokens(name),
        }));
        // A name counts as covered when it is a substring of a curated name or
        // vice versa, or uses the same tokens in another order, so "Zenfone 6"
        // matches "Asus Zenfone 6 (ZS630KL)" and "Odin2 Mini" matches
        // "Odin 2 Mini". Different model numbers still surface as gaps.
        const covered = (name: string) => {
          const value = loose(name);
          const compactValue = compact(name);
          const nameTokens = tokens(name);
          return known.some((curated) => {
            if (
              curated.loose.includes(value) ||
              value.includes(curated.loose) ||
              curated.compact.includes(compactValue) ||
              compactValue.includes(curated.compact)
            ) {
              return true;
            }
            const subset = (left: Set<string>, right: Set<string>) =>
              [...left].every((token) => right.has(token));
            return (
              subset(nameTokens, curated.tokens) ||
              subset(curated.tokens, nameTokens)
            );
          });
        };
        const missing = [...variants.keys()]
          .filter((name) => !covered(name))
          .sort((a, b) => a.localeCompare(b));
        if (missing.length > 0) {
          nameGaps.push({
            vendor: device.vendor,
            vendorName: vendorName(device.vendor),
            codename: device.codename,
            curated: curatedNames,
            observed: missing,
          });
        }
      }
    }

    if (curated || catalogKeys.has(key)) continue;

    const sources: RegistryNameSource[] = [...(names ?? [])]
      .map(([name, romIds]) => ({ name, romIds: [...romIds].sort() }))
      .sort(
        (a, b) =>
          b.romIds.length - a.romIds.length || a.name.localeCompare(b.name),
      );
    const distinct = new Set(sources.map((source) => normalized(source.name)));
    const name = names ? ([...names.keys()][0] ?? null) : null;

    candidates.push({
      vendor: device.vendor,
      vendorName: vendorName(device.vendor),
      codename: device.codename,
      name,
      sources,
      conflict: distinct.size > 1,
      suspicious: name !== null && nameIssues(name, device.codename).length > 0,
      issues: name === null ? [] : nameIssues(name, device.codename),
    });
  }

  candidates.sort(
    (a, b) =>
      a.vendorName.localeCompare(b.vendorName) ||
      a.vendor.localeCompare(b.vendor) ||
      a.codename.localeCompare(b.codename),
  );
  const conflicts = candidates.filter((candidate) => candidate.conflict);
  nameGaps.sort(
    (a, b) =>
      a.vendorName.localeCompare(b.vendorName) ||
      a.vendor.localeCompare(b.vendor) ||
      a.codename.localeCompare(b.codename),
  );

  return {
    summary: {
      devices: deviceMap.size,
      registryEntries: Object.keys(DEVICE_NAMES).length,
      curated: [...coverage.values()].reduce(
        (sum, row) => sum + row.curated,
        0,
      ),
      sourceNamed: [...coverage.values()].reduce(
        (sum, row) => sum + row.sourceNamed,
        0,
      ),
      unnamed: [...coverage.values()].reduce(
        (sum, row) => sum + row.unnamed,
        0,
      ),
      conflicts: conflicts.length,
      suspicious: candidates.filter((candidate) => candidate.suspicious).length,
      nameGaps: nameGaps.length,
    },
    candidates,
    conflicts,
    nameGaps,
    coverage: [...coverage.values()].sort(
      (a, b) =>
        a.vendorName.localeCompare(b.vendorName) ||
        a.vendor.localeCompare(b.vendor),
    ),
  };
}

/** Build the disposable SQLite database from normalized records. */
export function buildDatabase(
  records: NormalizedRomDevice[],
  dbPath: string,
  catalog: readonly DeviceSeed[] = [],
  deadReferences: ReadonlySet<string> = new Set(),
  generatedAt?: string,
  blockedHosts: readonly BlockedHost[] = [],
  sourceHealth: readonly SourceHealthEntry[] = [],
  vendorSupport: VendorSupportSnapshot | null = null,
  rosterUpdates: RosterUpdatesSnapshot | null = null,
): BuildResult {
  for (const suffix of ["", "-wal", "-shm"]) {
    rmSync(dbPath + suffix, { force: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(generateDdl());
  const db = drizzle(sqlite);

  // Canonical casing: explicit overrides, then the curated registry, then
  // first-seen wins. The registry owns spelling (`CONTRIBUTING.md`), so seed it
  // before records and the catalogue; otherwise `fp3` and `FP3` become two
  // devices and one of them shadows the other's coverage.
  const casing = new Map<string, string>();
  const canonicalCasing = (raw: string): string => {
    const value =
      CANONICAL_CODENAMES[raw] ?? casing.get(raw.toLowerCase()) ?? raw;
    casing.set(raw.toLowerCase(), value);
    return value;
  };
  for (const key of Object.keys(DEVICE_NAMES)) {
    const [, codename] = key.split("\0");
    casing.set(codename.toLowerCase(), codename);
  }

  // Expand combined codenames, resolve casing, and learn each codename's
  // vendor from the records that report a brand (used to fill brand-less ones).
  const prepared: Prepared[] = [];
  const vendorsByCodename = new Map<string, Set<string>>();
  for (const record of records) {
    for (const part of expandCodename(record.codename)) {
      // Emulator images and unified build targets are not devices.
      if (isExcludedCodename(part)) continue;
      if (!isValidCodename(part)) continue;
      const canonical = canonicalCasing(part);
      // A source that names the manufacturer (LG built the Nexus 5) or the
      // parent company (OPPO listing a Realme) still describes the same device.
      // When its model name matches the curated entry under another vendor,
      // that vendor wins, so one phone does not become two. A codename shared
      // by different devices (sirius is both an Xperia and a Mi 8 SE) keeps
      // the reported vendor because the names differ.
      const reportedVendor =
        curatedVendorForName(canonical, record.name) ??
        vendorForBrand(record.brand) ??
        vendorForName(record.name);
      prepared.push({ record, part, canonical, vendor: reportedVendor });
      if (reportedVendor) {
        const vendors = vendorsByCodename.get(canonical) ?? new Set<string>();
        vendors.add(reportedVendor);
        vendorsByCodename.set(canonical, vendors);
      }
    }
  }

  const deviceMap = new Map<string, Device>();
  // Seeded from the curated catalog so ROMs with no current build target stay
  // in the database; sources only fill in ids the catalog does not know yet.
  const romMap = new Map<string, RomCatalogEntry>(
    Object.entries(ROMS).map(([id, rom]) => [id, rom]),
  );
  // Freshness travels with the ROM: a reader must be able to tell a roster
  // that stopped being reachable from one that stopped shipping builds.
  const healthByRom = new Map<string, SourceHealthEntry[]>();
  for (const entry of sourceHealth) {
    const list = healthByRom.get(entry.id);
    if (list) list.push(entry);
    else healthByRom.set(entry.id, [entry]);
  }
  // A device-scoped statement is only as fresh as the last successful read of
  // its source. The normalizer cannot know that alone (iodéOS's table has no
  // date field), so the build stamps the fetch date from source health.
  const readDateByRom = new Map<string, string>();
  for (const [romId, entries] of healthByRom) {
    const dates = entries
      .map((entry) => entry.lastSuccessAt)
      .filter((value): value is string => value !== null)
      .sort();
    if (dates.length > 0) {
      readDateByRom.set(romId, dates.at(-1)!.slice(0, 10));
    }
  }
  const edgeMap = new Map<string, Edge>();
  // Edges backed by at least one checkable record: a live citation, a build
  // date, or a relock statement.
  const checkable = new Set<string>();
  const aliasMap = new Map<string, Alias>();
  const sourceNames: SourceNames = new Map();
  // Names reported by rosters that list several models for one codename. Used
  // to flag curated entries that omit a model, without treating every source's
  // spelling of the same name as a gap.
  const variantNames: SourceNames = new Map();

  const ensureDevice = (vendor: string, codename: string): void => {
    const key = `${vendor}\0${codename}`;
    if (deviceMap.has(key)) return;
    const curated = deviceNames(vendor, codename);
    deviceMap.set(key, {
      vendor,
      codename,
      name: curated?.[0] ?? null,
      names: curated ?? null,
      bootloaderUnlock: null,
    });
  };

  // The registry is a device catalogue in its own right: every curated device
  // ships even when no roster reports it, with a ROM count of zero. This is
  // what lets /devices list devices before any ROM supports them.
  for (const key of Object.keys(DEVICE_NAMES)) {
    const [vendor, codename] = key.split("\0");
    // The curated names must not resurrect a build target the records dropped.
    if (isExcludedCodename(codename)) continue;
    ensureDevice(vendor, canonicalCasing(codename));
  }

  // Curated catalogue devices not reported by any ROM roster. Their names are
  // source-named rather than curated, so they stay outside the registry report.
  const catalogKeys = new Set<string>();
  const keysByCodename = new Map<string, string[]>();
  for (const [key, device] of deviceMap) {
    const codename = device.codename.toLowerCase();
    const keys = keysByCodename.get(codename) ?? [];
    keys.push(key);
    keysByCodename.set(codename, keys);
  }
  // Devices a ROM actually reports, plus the key's own row: a catalogue entry
  // for a catalogue-only device (a TV box with a generic name) is left alone.
  // The records are processed after the catalogue below, so compute the keys
  // from the prepared records now rather than from the still-empty edge map.
  const keysWithEdges = new Set<string>();
  for (const { record, canonical, vendor: reported } of prepared) {
    if (!record.hasBuild) continue;
    const vendor =
      reported ??
      soleVendor(vendorsByCodename.get(canonical)) ??
      vendorForCodename(canonical);
    if (!vendor) continue;
    const resolved = canonicalCodename(vendor, canonical);
    keysWithEdges.add(`${vendor}\0${resolved}`);
  }

  // Play brands a device by its maker (asus/flo) while a roster or the registry
  // brands it by the vendor (google/flo). When the codename and the model name
  // agree, the catalogue row is the same device and is dropped; a codename
  // shared by different models keeps both rows.
  const sameDeviceUnderAnotherVendor = (
    vendor: string,
    codename: string,
    names: readonly string[],
  ): boolean => {
    const wanted = new Set(names.map(baseName).filter(Boolean));
    const wantedComparable = new Set(names.map(comparableName).filter(Boolean));
    if (wanted.size === 0 && wantedComparable.size === 0) return false;
    for (const key of keysByCodename.get(codename.toLowerCase()) ?? []) {
      const existing = deviceMap.get(key);
      if (!existing || existing.vendor === vendor) continue;
      const curated = deviceNames(existing.vendor, existing.codename) !== null;
      if (!curated && !keysWithEdges.has(key)) continue;
      const existingNames = existing.names ?? [];
      if (
        existingNames.some(
          (name) =>
            wanted.has(baseName(name)) ||
            wantedComparable.has(comparableName(name)),
        )
      ) {
        return true;
      }
    }
    return false;
  };

  for (const device of catalog) {
    // Play's catalogue includes emulator and SDK images; they are not devices.
    if (isExcludedCodename(device.codename)) continue;
    const canonical = canonicalCodename(
      device.vendor,
      canonicalCasing(device.codename),
    );
    const ownKey = `${device.vendor}\0${canonical}`;
    if (
      !keysWithEdges.has(ownKey) &&
      sameDeviceUnderAnotherVendor(device.vendor, canonical, device.names)
    ) {
      continue;
    }
    ensureDevice(device.vendor, canonical);
    const key = `${device.vendor}\0${canonical}`;
    const existing = deviceMap.get(key);
    if (existing && !existing.names) {
      const names = [...new Set(device.names)].filter(Boolean);
      if (names.length > 0) {
        existing.names = names;
        existing.name = names[0] ?? null;
      }
    }
    catalogKeys.add(key);
    const codename = canonical.toLowerCase();
    const keys = keysByCodename.get(codename) ?? [];
    if (!keys.includes(key)) {
      keys.push(key);
      keysByCodename.set(codename, keys);
    }
  }

  // Union-find over device keys to build compatibility groups: the sets of
  // codenames a single build is valid for. Verified groups come from the device
  // tree; a roster grouping (a combined codename) declares one.
  const groupParent = new Map<string, string>();
  const groupMembers = new Map<string, Set<string>>();
  const groupMeta = new Map<
    string,
    { source: "declared" | "verified"; evidence: string }
  >();

  const ensureGroup = (key: string): void => {
    if (groupParent.has(key)) return;
    groupParent.set(key, key);
    groupMembers.set(key, new Set([key]));
    groupMeta.set(key, { source: "declared", evidence: "" });
  };

  const groupRoot = (key: string): string => {
    let root = key;
    while (groupParent.get(root) !== root) root = groupParent.get(root)!;
    let current = key;
    while (groupParent.get(current) !== root) {
      const next = groupParent.get(current)!;
      groupParent.set(current, root);
      current = next;
    }
    return root;
  };

  const joinGroup = (
    a: string,
    b: string,
    meta: { source: "declared" | "verified"; evidence: string },
  ): void => {
    ensureGroup(a);
    ensureGroup(b);
    const rootA = groupRoot(a);
    const rootB = groupRoot(b);
    const existing = groupMeta.get(rootA)!;
    // A verified fact wins over a declared one; otherwise keep what we have.
    const merged =
      meta.source === "verified" || !existing.evidence ? meta : existing;
    if (rootA === rootB) {
      groupMeta.set(rootA, merged);
      return;
    }
    groupParent.set(rootB, rootA);
    const members = groupMembers.get(rootA)!;
    for (const member of groupMembers.get(rootB)!) members.add(member);
    groupMembers.delete(rootB);
    groupMeta.delete(rootB);
    groupMeta.set(rootA, merged);
  };

  // Records that end on an `unknown` device. The build still completes so the
  // audit can name every one with its roster; the audit then fails the build.
  const unattributed: UnattributedRecord[] = [];
  const unattributedKeys = new Set<string>();

  for (const { record, part, canonical, vendor: reported } of prepared) {
    romMap.set(
      record.romId,
      romMap.get(record.romId) ?? {
        name: record.romName,
        status: "unknown",
      },
    );

    const inherited =
      soleVendor(vendorsByCodename.get(canonical)) ??
      vendorForCodename(canonical);
    const vendor = reported ?? inherited ?? UNKNOWN_VENDOR;
    const resolved = canonicalCodename(vendor, canonical);
    if (vendor === UNKNOWN_VENDOR) {
      const key = `${record.romId}\0${resolved}\0${record.brand ?? ""}`;
      if (!unattributedKeys.has(key)) {
        unattributedKeys.add(key);
        unattributed.push({
          romId: record.romId,
          codename: resolved,
          brand: record.brand,
          name: record.name,
        });
      }
    }
    const deviceKey = `${vendor}\0${resolved}`;

    const device = deviceMap.get(deviceKey) ?? {
      vendor,
      codename: resolved,
      name: null,
      names: null,
      bootloaderUnlock: null,
    };
    // Names come only from the curated registry. Uncurated devices stay
    // unnamed (the UI shows the codename) until they are added.
    const curated = deviceNames(vendor, resolved);
    if (curated) {
      device.names = curated;
      device.name = curated[0] ?? null;
    }
    deviceMap.set(deviceKey, device);

    if (record.bootloaderUnlock) {
      const checkedAt =
        readDateByRom.get(record.romId) ??
        (generatedAt ?? new Date().toISOString()).slice(0, 10);
      const incoming: DeviceBootloaderUnlock = {
        ...record.bootloaderUnlock,
        checkedAt,
      };
      if (
        !device.bootloaderUnlock ||
        UNLOCK_RANK[incoming.status] >
          UNLOCK_RANK[device.bootloaderUnlock.status]
      ) {
        device.bootloaderUnlock = incoming;
      }
    }

    if (record.name || record.names.length > 0) {
      const observed = new Set(
        [record.name, ...record.names].filter(
          (name): name is string => name !== null && name !== "",
        ),
      );
      const names =
        sourceNames.get(deviceKey) ?? new Map<string, Set<string>>();
      for (const name of observed) {
        const romIds = names.get(name) ?? new Set<string>();
        romIds.add(record.romId);
        names.set(name, romIds);
      }
      sourceNames.set(deviceKey, names);
    }

    if (record.names.length > 0) {
      const variants =
        variantNames.get(deviceKey) ?? new Map<string, Set<string>>();
      for (const name of record.names) {
        const romIds = variants.get(name) ?? new Set<string>();
        romIds.add(record.romId);
        variants.set(name, romIds);
      }
      variantNames.set(deviceKey, variants);
    }

    // Only record aliases that differ beyond casing: lookups are
    // case-insensitive, so a casing variant is not a distinct codename.
    if (part.toLowerCase() !== resolved.toLowerCase()) {
      aliasMap.set(`${vendor}\0${part}`, {
        vendor,
        alias: part,
        codename: resolved,
      });
    }

    // A roster entry without a build proves the source names the device (the
    // provenance above), not that it supports it. No edge until a build exists.
    if (!record.hasBuild) continue;

    const key = `${record.romId}\0${deviceKey}`;
    // A source that states relock support for the device itself outranks a
    // ROM-wide statement in `data/relock.ts`.
    const relock = record.relock
      ? {
          ...record.relock,
          verifiedAt:
            readDateByRom.get(record.romId) ?? record.relock.verifiedAt,
          scope: "device" as const,
        }
      : relockFor(record.romId, vendor, resolved);
    const verifiedBoot = verifiedBootFor(record.romId, vendor, resolved);
    const edge = edgeMap.get(key) ?? {
      romId: record.romId,
      vendor,
      codename: resolved,
      referenceUrl: null,
      referenceKind: record.referenceKind,
      reportedCodename: null,
      buildDate: null,
      securityPatch: null,
      androidVersion: null,
      buildKind: record.buildKind,
      relockStatus: relock?.status ?? null,
      relockSummary: relock?.summary ?? null,
      relockSourceUrl: relock?.sourceUrl ?? null,
      relockVerifiedAt: relock?.verifiedAt ?? null,
      relockScope: relock?.scope ?? null,
      verifiedBootStatus: verifiedBoot?.status ?? null,
      verifiedBootSummary: verifiedBoot?.summary ?? null,
      verifiedBootSourceUrl: verifiedBoot?.sourceUrl ?? null,
      verifiedBootVerifiedAt: verifiedBoot?.verifiedAt ?? null,
      verifiedBootScope: verifiedBoot?.scope ?? null,
      lifecycleStatus: record.lifecycle?.status ?? null,
      lifecycleSummary: record.lifecycle?.summary ?? null,
      lifecycleSourceUrl: record.lifecycle?.sourceUrl ?? null,
    };
    // An explicit lifecycle statement attaches to the pair even when another
    // roster for the same ROM created the edge first. Absence does not erase it.
    if (
      record.lifecycle &&
      (edge.lifecycleStatus === null || edge.lifecycleStatus === "unknown")
    ) {
      edge.lifecycleStatus = record.lifecycle.status;
      edge.lifecycleSummary = record.lifecycle.summary;
      edge.lifecycleSourceUrl = record.lifecycle.sourceUrl;
    }
    // A later roster for the same ROM can carry the device-scoped relock
    // statement the edge was created without (e.g. iodéOS's tree and its
    // supported-devices table, or an /e/OS branch file and the device page).
    if (record.relock && edge.relockScope !== "device") {
      edge.relockStatus = record.relock.status;
      edge.relockSummary = record.relock.summary;
      edge.relockSourceUrl = record.relock.sourceUrl;
      edge.relockVerifiedAt =
        readDateByRom.get(record.romId) ?? record.relock.verifiedAt;
      edge.relockScope = "device";
    }
    // Two rosters for the same ROM (e.g. the markdown list and the site index)
    // can describe the same device; the newest build is the fact, and its patch
    // level belongs to that build.
    if (
      record.buildDate &&
      (!edge.buildDate || record.buildDate > edge.buildDate)
    ) {
      edge.buildDate = record.buildDate;
      edge.securityPatch = record.securityPatch;
      edge.androidVersion = record.androidVersion;
      // The kind belongs to the newest build, so it moves with the date.
      edge.buildKind = record.buildKind;
    } else if (!record.buildDate || record.buildDate === edge.buildDate) {
      if (!edge.securityPatch) edge.securityPatch = record.securityPatch;
      if (!edge.androidVersion) edge.androidVersion = record.androidVersion;
      // A source that states the kind fills an unknown; two different
      // statements about the same build are not resolved by guessing. A record
      // without a date says nothing about the newest build's kind.
      if (record.buildDate === edge.buildDate) {
        if (edge.buildKind === "unknown") {
          edge.buildKind = record.buildKind;
        } else if (
          record.buildKind !== "unknown" &&
          record.buildKind !== edge.buildKind
        ) {
          edge.buildKind = "unknown";
        }
      }
    }
    // A citation confirmed dead is dropped rather than published: an
    // unverifiable citation is worse than none. Derived URLs are also dropped
    // on a host that no longer resolves (curated in `reference-blocklist.json`,
    // because it never answers 404); an observed citation from that host stays
    // evidence until the page itself answers 404/410.
    const citationDropped = Boolean(
      record.referenceUrl &&
      (deadReferences.has(record.referenceUrl) ||
        (record.referenceKind === "derived" &&
          isBlockedHost(hostOf(record.referenceUrl), blockedHosts))),
    );
    const referenceUrl = citationDropped
      ? record.referenceUrl
        ? referenceFallbackFor(record.referenceUrl)
        : null
      : record.referenceUrl;
    if (
      !citationDropped ||
      record.buildDate !== null ||
      record.relock !== null ||
      record.lifecycle !== null
    ) {
      checkable.add(key);
    }
    if (edge.referenceUrl === null && referenceUrl) {
      edge.referenceUrl = referenceUrl;
      edge.referenceKind = record.referenceKind;
    } else if (
      referenceUrl &&
      edge.referenceKind === "derived" &&
      record.referenceKind === "observed"
    ) {
      // A citation the source published beats one we built ourselves.
      edge.referenceUrl = referenceUrl;
      edge.referenceKind = "observed";
    }
    // A covering entry (a variant reported under a different main codename)
    // records that main. A rename resolves to the same device, so it does not.
    if (record.reportedCodename) {
      const main = canonicalCodename(
        vendor,
        canonicalCasing(record.reportedCodename),
      );
      if (main !== resolved) {
        edge.reportedCodename ??= main;
        joinGroup(`${vendor}\0${main}`, `${vendor}\0${resolved}`, {
          source: "declared",
          evidence: `${record.romId} roster`,
        });
      }
    }
    edgeMap.set(key, edge);
  }

  // Verified groups are authoritative: a build is valid for every member, even
  // when no roster names the variant. Make sure each member is a real device.
  for (const group of [...VERIFIED_GROUPS, ...DECLARED_GROUPS]) {
    const keys = group.members.map((member) => {
      ensureDevice(group.vendor, member);
      return `${group.vendor}\0${member}`;
    });
    for (const key of keys) {
      joinGroup(keys[0], key, {
        source: group.source,
        evidence: group.evidence,
      });
    }
  }

  // Materialize each group as symmetric coverage rows: every member is covered
  // by builds for every other member.
  const coverageRows: Coverage[] = [];
  for (const [root, members] of groupMembers) {
    if (members.size < 2) continue;
    const meta = groupMeta.get(root)!;
    const list = [...members];
    for (const member of list) {
      const [vendor, codename] = member.split("\0");
      for (const other of list) {
        if (other === member) continue;
        coverageRows.push({
          vendor,
          codename,
          variantCodename: other.split("\0")[1],
          source: meta.source,
          evidence: meta.evidence,
        });
      }
    }
  }

  // A claim needs something a reader can check. When the only citation is a
  // derived URL the reference gate found dead, and the record carries no build
  // date, nothing is left to verify (the /e/OS branch snapshots name devices
  // the current roster no longer lists). The snapshot stays as provenance; the
  // claim is not published. A device-scoped relock statement is evidence in its
  // own right. Records the pipeline never cited are left alone: that is an
  // adapter gap, not a dropped citation.
  for (const key of edgeMap.keys()) {
    if (!checkable.has(key)) edgeMap.delete(key);
  }

  const edges = [...edgeMap.values()];
  const aliasRows = [...aliasMap.values()];

  // ROMs per device, counting builds inherited from a covered variant. Mirrors
  // the `covered` update below and `chipsFor()` in the API; stored so search
  // can rank by coverage without walking every edge.
  const romsByDevice = new Map<string, Set<string>>();
  const addRom = (vendor: string, codename: string, romId: string) => {
    const key = `${vendor}\0${codename}`;
    const roms = romsByDevice.get(key);
    if (roms) roms.add(romId);
    else romsByDevice.set(key, new Set([romId]));
  };
  for (const edge of edges) {
    if (edge.lifecycleStatus === "unsupported") continue;
    addRom(edge.vendor, edge.codename, edge.romId);
  }
  for (const members of groupMembers.values()) {
    const union = new Set<string>();
    for (const member of members) {
      for (const romId of romsByDevice.get(member) ?? []) union.add(romId);
    }
    for (const member of members) {
      const roms = romsByDevice.get(member) ?? new Set<string>();
      for (const romId of union) roms.add(romId);
      romsByDevice.set(member, roms);
    }
  }

  // The curated registry is independent of source coverage: every entry ships,
  // even when no roster currently names the device.
  const registryRows: RegistryRow[] = Object.entries(DEVICE_NAMES)
    .map(([key, names]) => {
      const [vendor, rawCodename] = key.split("\0");
      const codename = canonicalCasing(rawCodename);
      const provenance = registryProvenance(
        names,
        sourceNames.get(`${vendor}\0${codename}`),
      );
      return {
        vendor,
        codename,
        name: names[0] ?? codename,
        names: JSON.stringify(names),
        confidence: provenance.confidence,
        sources: JSON.stringify(provenance.sources),
      };
    })
    .sort((a, b) =>
      `${a.vendor}\0${a.codename}`.localeCompare(`${b.vendor}\0${b.codename}`),
    );

  const registryReport = buildRegistryReport(
    deviceMap,
    sourceNames,
    catalogKeys,
    variantNames,
  );

  // The snapshot timestamp, not the moment this database happened to be
  // written: a partial rebuild must not disagree with the JSON export. The
  // caller passes the normalized snapshot's time; tests may pass their own.
  // SOURCE_DATE_EPOCH keeps reproducible builds possible.
  const builtAt =
    generatedAt ??
    (process.env.SOURCE_DATE_EPOCH
      ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString()
      : new Date().toISOString());
  const metaRows: Array<[string, string]> = [
    ["generatedAt", builtAt],
    [
      "contentHash",
      contentHash(
        romMap,
        deviceMap,
        edges,
        coverageRows,
        registryRows,
        aliasRows,
        BOOTLOADER_POLICIES,
        rosterUpdates,
      ),
    ],
  ];

  // One transaction: all-or-nothing, and far faster than per-row commits.
  db.transaction((tx) => {
    for (const [id, rom] of romMap) {
      const update = rosterUpdates?.entries[id];
      tx.insert(roms)
        .values({
          id,
          name: rom.name,
          status: rom.status,
          tagline: rom.tagline ?? null,
          sourceUrl: ROM_SOURCE_URLS[id] ?? null,
          rosterUpdatedAt: update?.updatedAt ?? null,
          rosterUrl: update?.url ?? null,
          sourceHealth: healthByRom.has(id)
            ? JSON.stringify(
                healthByRom
                  .get(id)!
                  .map((entry) => ({
                    file: entry.file,
                    lastSuccessAt: entry.lastSuccessAt,
                    lastError: entry.lastError,
                  }))
                  .sort((a, b) => a.file.localeCompare(b.file)),
              )
            : null,
        })
        .run();
    }
    for (const device of deviceMap.values()) {
      const support = vendorSupport
        ? (matchVendorSupportForNames(vendorSupport, device.vendor, [
            device.name,
            ...(device.names ?? []),
          ])?.support ?? null)
        : null;
      tx.insert(devices)
        .values({
          vendor: device.vendor,
          codename: device.codename,
          name: device.name,
          names: device.names ? JSON.stringify(device.names) : null,
          romCount:
            romsByDevice.get(`${device.vendor}\0${device.codename}`)?.size ?? 0,
          bootloaderUnlock: device.bootloaderUnlock
            ? JSON.stringify(device.bootloaderUnlock)
            : null,
          vendorSupport: support ? JSON.stringify(support) : null,
        })
        .run();
    }
    for (const row of registryRows) {
      tx.insert(registry).values(row).run();
    }
    for (const policy of BOOTLOADER_POLICIES) {
      tx.insert(bootloaderPolicies)
        .values({
          ...policy,
          conditions: JSON.stringify(policy.conditions),
        })
        .run();
    }
    for (const edge of edges) {
      tx.insert(romDevices).values(edge).run();
    }
    for (const alias of aliasRows) {
      tx.insert(aliases).values(alias).run();
    }
    for (const coverage of coverageRows) {
      tx.insert(deviceVariants).values(coverage).run();
    }
    // Coverage is a fact about the build, so bake it into the row: gets,
    // filters and ordering can then use a plain integer instead of a
    // correlated EXISTS over every device.
    tx.run(sql`
      update devices set covered = 1
      where exists (
        select 1 from rom_devices rd
        where rd.vendor = devices.vendor and rd.codename = devices.codename
          and coalesce(rd.lifecycle_status, '') != 'unsupported'
      ) or exists (
        select 1 from device_variants dv
        join rom_devices rd on rd.vendor = dv.vendor and rd.codename = dv.codename
        where dv.vendor = devices.vendor
          and dv.variant_codename = devices.codename
          and coalesce(rd.lifecycle_status, '') != 'unsupported'
      )
    `);
    for (const [key, value] of metaRows) {
      tx.insert(meta).values({ key, value }).run();
    }
  });

  sqlite.close();

  return {
    romCount: romMap.size,
    deviceCount: deviceMap.size,
    catalogCount: catalogKeys.size,
    edgeCount: edges.length,
    registryCount: registryRows.length,
    registryReport,
    aliases: aliasRows,
    unattributed,
    generatedAt: builtAt,
  };
}
