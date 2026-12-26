import type {
  BootloaderPolicy,
  BrowseDevice,
  DeviceVariant,
  Mapping,
  Meta,
  RegistryEntry,
  RomDetail,
  VendorSupportRecord,
} from "@unrom/contract";

import {
  canonicalCodename,
  expandCodename,
  isExcludedCodename,
  isValidCodename,
  vendorForBrand,
  vendorForCodename,
  vendorForName,
} from "../data/identity.ts";
import { curatedEntriesForCodename } from "../data/registry.ts";
import { isObservedBlockedHost } from "../data/observed-exceptions.ts";
import { isAcceptedDuplicateCodename } from "../data/catalog-duplicate-policy.ts";
import { RELOCK_RULES } from "../data/relock.ts";
import { referenceFallbackFor } from "../data/reference-fallbacks.ts";
import { VERIFIED_BOOT_RULES } from "../data/verified-boot.ts";
import type { SourceHealthEntry } from "../ingest/health.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

export interface AccuracyDataset {
  meta: Meta;
  devices: BrowseDevice[];
  vendorSupport: VendorSupportRecord[];
  bootloaderPolicies: BootloaderPolicy[];
  registry: RegistryEntry[];
  roms: RomDetail[];
  mappings: Mapping[];
  variants: DeviceVariant[];
}

export interface AccuracyCatalogEntry {
  vendor: string;
  codename: string;
  names: readonly string[];
}

export interface AccuracyAuditReportInput {
  checked: { records: number; devices: number };
  issues: readonly unknown[];
}

export interface AccuracyObservedEntry {
  url: string;
  state: string;
}

export interface AccuracyInput {
  dataset: AccuracyDataset;
  normalized: readonly NormalizedRomDevice[];
  snapshotRecords?: readonly NormalizedRomDevice[];
  auditReport?: AccuracyAuditReportInput;
  sourceHealth?: readonly SourceHealthEntry[];
  observed?: { entries: readonly AccuracyObservedEntry[] };
  deadReferences?: ReadonlySet<string>;
  catalog?: readonly AccuracyCatalogEntry[];
  registryReport?: {
    summary: { nameGaps: number; conflicts: number; suspicious: number };
    nameGaps?: readonly {
      vendor: string;
      codename: string;
      curated: readonly string[];
      observed: readonly string[];
    }[];
  };
  sampleSize?: number;
}

export interface AccuracyCheck {
  name: string;
  passed: boolean;
  checked: number;
  issueCount: number;
  issues: string[];
}

export interface AccuracySample {
  field: string;
  key: string;
  claim: Record<string, unknown>;
  source: "source" | "curated" | "catalog";
  sourceUrl: string | null;
  referenceUrl: string | null;
}

export interface AccuracyReport {
  generatedAt: string;
  dataset: {
    generatedAt: string;
    contentHash: string;
    devices: number;
    mappings: number;
    roms: number;
    normalizedRecords: number;
  };
  checks: AccuracyCheck[];
  warnings: string[];
  metrics: {
    coverage: Record<string, { count: number; total: number; pct: number }>;
    references: {
      mappingsMissing: number;
      mappingsObserved: number;
      mappingsDerived: number;
      observedOk: number;
      observedBlocked: number;
      observedUnprobed: number;
      observedBlockedExpected: number;
      observedUnprobedExpected: number;
      deadReferencesKnown: number;
    };
    devices: {
      total: number;
      named: number;
      curated: number;
      catalogBacked: number;
      vendors: number;
      nameCollisionDevices: number;
      duplicateLikePairs: number;
      genericTvDuplicatePairs: number;
      acceptedDuplicateLikePairs: number;
      otherDuplicateLikePairs: number;
    };
    nameGaps: number;
  };
  samples: AccuracySample[];
}

const MAX_ISSUES_PER_CHECK = 100;

function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function pct(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((1000 * count) / total) / 10;
}

function comparableName(value: string | null): string {
  return (value ?? "").replace(/[^a-z0-9]+/gi, "").toLowerCase();
}

function curatedVendorForName(
  codename: string,
  name: string | null,
): string | null {
  const key = comparableName(name);
  if (!key) return null;
  const matches = curatedEntriesForCodename(codename).filter((entry) =>
    entry.names.some((entryName) => comparableName(entryName) === key),
  );
  return matches.length === 1 ? matches[0]!.vendor : null;
}

function recordKey(romId: string, vendor: string, codename: string): string {
  return `${romId}\0${vendor.toLowerCase()}\0${codename.toLowerCase()}`;
}

interface PreparedRecord {
  record: NormalizedRomDevice;
  canonical: string;
  reportedVendor: string | null;
}

/**
 * Mirror the build's identity resolution so a published mapping can be matched
 * to the normalized record that produced it. This is deliberately independent
 * of the SQLite build: it reads the raw normalized records and the curated
 * identity rules directly.
 */
function buildProvenanceIndex(
  records: readonly NormalizedRomDevice[],
): Map<string, NormalizedRomDevice[]> {
  const prepared: PreparedRecord[] = [];
  const vendorsByCodename = new Map<string, Set<string>>();

  for (const record of records) {
    for (const part of expandCodename(record.codename)) {
      if (isExcludedCodename(part) || !isValidCodename(part)) continue;
      const reportedVendor =
        curatedVendorForName(part, record.name) ??
        vendorForBrand(record.brand) ??
        vendorForName(record.name);
      prepared.push({ record, canonical: part, reportedVendor });
      if (reportedVendor) {
        const vendors = vendorsByCodename.get(part.toLowerCase()) ?? new Set();
        vendors.add(reportedVendor);
        vendorsByCodename.set(part.toLowerCase(), vendors);
      }
    }
  }

  const index = new Map<string, NormalizedRomDevice[]>();
  for (const { record, canonical, reportedVendor } of prepared) {
    const inheritedVendors = vendorsByCodename.get(canonical.toLowerCase());
    const inherited =
      inheritedVendors && inheritedVendors.size === 1
        ? [...inheritedVendors][0]!
        : (vendorForCodename(canonical) ?? "unknown");
    const vendor = reportedVendor ?? inherited;
    const resolved = canonicalCodename(vendor, canonical);
    const key = recordKey(record.romId, vendor, resolved);
    const list = index.get(key);
    if (list) list.push(record);
    else index.set(key, [record]);
  }

  return index;
}

function hashKey(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function sampleItems<T>(
  items: readonly T[],
  size: number,
  key: (item: T) => string,
): T[] {
  if (size <= 0 || items.length === 0) return [];
  return [...items]
    .map((item) => ({ item, hash: hashKey(key(item)) + key(item) }))
    .sort((a, b) => a.hash.localeCompare(b.hash))
    .slice(0, size)
    .map((entry) => entry.item);
}

function makeCheck(
  name: string,
  checked: number,
  issues: string[],
): AccuracyCheck {
  const issueCount = issues.length;
  return {
    name,
    passed: issueCount === 0,
    checked,
    issueCount,
    issues: issues.slice(0, MAX_ISSUES_PER_CHECK),
  };
}

function buildSamples(
  dataset: AccuracyDataset,
  size: number,
): AccuracySample[] {
  const samples: AccuracySample[] = [];
  const add = (
    field: string,
    items: readonly Mapping[],
    key: (mapping: Mapping) => string,
    claim: (mapping: Mapping) => Record<string, unknown>,
  ) => {
    for (const mapping of sampleItems(items, size, key)) {
      samples.push({
        field,
        key: key(mapping),
        claim: claim(mapping),
        source: "source",
        sourceUrl:
          mapping.referenceUrl ??
          mapping.relock?.sourceUrl ??
          mapping.verifiedBoot?.sourceUrl ??
          mapping.lifecycle?.sourceUrl ??
          null,
        referenceUrl: mapping.referenceUrl,
      });
    }
  };

  add(
    "mapping.build",
    dataset.mappings.filter((mapping) => mapping.build !== null),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      build: mapping.build,
      buildKind: mapping.buildKind,
    }),
  );
  add(
    "mapping.securityPatch",
    dataset.mappings.filter((mapping) => Boolean(mapping.build?.securityPatch)),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      buildDate: mapping.build?.date,
      securityPatch: mapping.build?.securityPatch,
    }),
  );
  add(
    "mapping.androidVersion",
    dataset.mappings.filter((mapping) =>
      Boolean(mapping.build?.androidVersion),
    ),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      buildDate: mapping.build?.date,
      androidVersion: mapping.build?.androidVersion,
    }),
  );
  add(
    "mapping.buildKind",
    dataset.mappings.filter((mapping) => mapping.buildKind !== "unknown"),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      buildKind: mapping.buildKind,
      buildDate: mapping.build?.date,
    }),
  );
  add(
    "mapping.relockSupported",
    dataset.mappings.filter(
      (mapping) => mapping.relock?.status === "supported",
    ),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      relock: mapping.relock,
    }),
  );
  add(
    "mapping.relockUnsupported",
    dataset.mappings.filter(
      (mapping) => mapping.relock?.status === "unsupported",
    ),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      relock: mapping.relock,
    }),
  );
  add(
    "mapping.verifiedBoot",
    dataset.mappings.filter((mapping) => mapping.verifiedBoot !== null),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      verifiedBoot: mapping.verifiedBoot,
    }),
  );
  add(
    "mapping.lifecycle",
    dataset.mappings.filter((mapping) => mapping.lifecycle !== null),
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      lifecycle: mapping.lifecycle,
    }),
  );
  add(
    "mapping.support",
    dataset.mappings,
    (mapping) => `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
    (mapping) => ({
      rom: mapping.romId,
      device: `${mapping.vendor}/${mapping.codename}`,
      referenceUrl: mapping.referenceUrl,
      referenceKind: mapping.referenceKind,
      build: mapping.build,
    }),
  );

  for (const support of sampleItems(
    dataset.vendorSupport,
    size,
    (row) => `${row.vendor}/${row.codename}/${row.endsAt}`,
  )) {
    samples.push({
      field: "vendorSupport",
      key: `${support.vendor}/${support.codename}`,
      claim: { ...support },
      source: "curated",
      sourceUrl: support.sourceUrl,
      referenceUrl: support.sourceUrl,
    });
  }
  for (const policy of sampleItems(
    dataset.bootloaderPolicies,
    size,
    (row) => row.vendor,
  )) {
    samples.push({
      field: "bootloaderPolicy",
      key: policy.vendor,
      claim: { ...policy },
      source: "curated",
      sourceUrl: policy.sourceUrl,
      referenceUrl: policy.sourceUrl,
    });
  }

  const registryKeys = new Set(
    dataset.registry.map((entry) => `${entry.vendor}\0${entry.codename}`),
  );
  const curatedDevices = dataset.devices.filter((device) =>
    registryKeys.has(`${device.vendor}\0${device.codename}`),
  );
  const catalogDevices = dataset.devices.filter(
    (device) => !registryKeys.has(`${device.vendor}\0${device.codename}`),
  );
  const deviceSample = (
    field: string,
    source: AccuracySample["source"],
    devices: readonly BrowseDevice[],
  ) => {
    for (const device of sampleItems(
      devices,
      size,
      (item) => `${item.vendor}/${item.codename}/${item.name ?? ""}`,
    )) {
      samples.push({
        field,
        key: `${device.vendor}/${device.codename}`,
        claim: {
          vendor: device.vendor,
          vendorName: device.vendorName,
          codename: device.codename,
          name: device.name,
          names: device.names,
          aliases: device.aliases,
        },
        source,
        sourceUrl: null,
        referenceUrl: null,
      });
    }
  };
  deviceSample("device.curated", "curated", curatedDevices);
  deviceSample("device.catalog", "catalog", catalogDevices);

  return samples;
}

export function auditAccuracy(input: AccuracyInput): AccuracyReport {
  const {
    dataset,
    normalized,
    snapshotRecords,
    auditReport,
    sourceHealth,
    observed,
    deadReferences = new Set<string>(),
    catalog,
    registryReport,
  } = input;
  const checks: AccuracyCheck[] = [];
  const warnings: string[] = [];
  const provenanceIndex = buildProvenanceIndex(normalized);
  const generatedDate = dataset.meta.generatedAt.slice(0, 10);

  // Raw snapshot → normalized artifact. The check runs the parsers again and
  // compares the result, catching a stale or hand-edited normalized file.
  if (snapshotRecords) {
    const issues: string[] = [];
    if (snapshotRecords.length !== normalized.length) {
      issues.push(
        `count differs: snapshots ${snapshotRecords.length}, normalized ${normalized.length}`,
      );
    }
    const length = Math.min(snapshotRecords.length, normalized.length);
    for (let i = 0; i < length; i++) {
      if (
        JSON.stringify(snapshotRecords[i]) !== JSON.stringify(normalized[i])
      ) {
        issues.push(
          `record ${i + 1} differs (${normalized[i]?.romId ?? "?"}/${normalized[i]?.codename ?? "?"})`,
        );
        if (issues.length >= MAX_ISSUES_PER_CHECK) break;
      }
    }
    checks.push(makeCheck("snapshot-normalized", normalized.length, issues));
  }

  if (auditReport) {
    const issues: string[] = [];
    if (auditReport.issues.length > 0) {
      issues.push(`${auditReport.issues.length} build audit issue(s)`);
    }
    if (auditReport.checked.records !== normalized.length) {
      issues.push(
        `audit checked ${auditReport.checked.records} records, normalized has ${normalized.length}`,
      );
    }
    if (auditReport.checked.devices !== dataset.devices.length) {
      issues.push(
        `audit checked ${auditReport.checked.devices} devices, dataset has ${dataset.devices.length}`,
      );
    }
    checks.push(
      makeCheck(
        "build-audit",
        normalized.length + dataset.devices.length,
        issues,
      ),
    );
  }

  // Device index: unique keys, complete identities, aliases and variants.
  {
    const issues: string[] = [];
    const keys = new Set<string>();
    for (const device of dataset.devices) {
      const key = `${device.vendor}\0${device.codename}`;
      if (keys.has(key))
        issues.push(`duplicate device key ${device.vendor}/${device.codename}`);
      keys.add(key);
      if (!device.vendor.trim())
        issues.push(`device ${device.codename} has empty vendor`);
      if (!device.vendorName.trim())
        issues.push(
          `device ${device.vendor}/${device.codename} has empty vendorName`,
        );
      if (!device.name || !device.name.trim()) {
        issues.push(
          `device ${device.vendor}/${device.codename} has no display name`,
        );
      }
      for (const alias of device.aliases) {
        if (!alias.trim())
          issues.push(
            `device ${device.vendor}/${device.codename} has empty alias`,
          );
      }
    }
    for (const variant of dataset.variants) {
      const main = `${variant.vendor}\0${variant.codename}`;
      const covered = `${variant.vendor}\0${variant.variantCodename}`;
      if (!keys.has(main)) {
        issues.push(
          `variant ${variant.vendor}/${variant.variantCodename} references missing device ${variant.vendor}/${variant.codename}`,
        );
      }
      if (!keys.has(covered)) {
        issues.push(
          `variant ${variant.vendor}/${variant.variantCodename} references missing variant device`,
        );
      }
      if (!variant.evidence.trim()) {
        issues.push(
          `variant ${variant.vendor}/${variant.codename}/${variant.variantCodename} has no evidence`,
        );
      }
    }
    checks.push(
      makeCheck(
        "device-index",
        dataset.devices.length + dataset.variants.length,
        issues,
      ),
    );
  }

  // Registry ↔ device consistency.
  {
    const issues: string[] = [];
    const registryKeys = new Set<string>();
    const deviceByKey = new Map(
      dataset.devices.map((device) => [
        `${device.vendor}\0${device.codename}`,
        device,
      ]),
    );
    for (const entry of dataset.registry) {
      const key = `${entry.vendor}\0${entry.codename}`;
      if (registryKeys.has(key))
        issues.push(`duplicate registry key ${entry.vendor}/${entry.codename}`);
      registryKeys.add(key);
      const device = deviceByKey.get(key);
      if (!device) {
        issues.push(
          `registry entry ${entry.vendor}/${entry.codename} has no device row`,
        );
        continue;
      }
      if (device.name !== entry.name) {
        issues.push(
          `device name differs for ${entry.vendor}/${entry.codename}: registry "${entry.name}" vs device "${device.name ?? ""}"`,
        );
      }
      if (JSON.stringify(device.names) !== JSON.stringify(entry.names)) {
        issues.push(
          `device names differ from registry for ${entry.vendor}/${entry.codename}`,
        );
      }
      if (device.confidence !== entry.confidence) {
        issues.push(
          `confidence differs for ${entry.vendor}/${entry.codename}: registry "${entry.confidence}" vs device "${device.confidence ?? "null"}"`,
        );
      }
    }
    if (
      registryReport &&
      (registryReport.summary.conflicts > 0 ||
        registryReport.summary.suspicious > 0)
    ) {
      issues.push(
        `registry report has ${registryReport.summary.conflicts} conflict(s), ${registryReport.summary.suspicious} suspicious name(s)`,
      );
    }
    checks.push(
      makeCheck("registry-consistency", dataset.registry.length, issues),
    );
  }

  // Catalog backing: every non-registry device must come from the raw Play
  // catalogue with the published name among the catalogue's names.
  if (catalog) {
    const issues: string[] = [];
    const registryKeys = new Set(
      dataset.registry.map((entry) => `${entry.vendor}\0${entry.codename}`),
    );
    const catalogByKey = new Map(
      catalog.map((entry) => [
        `${entry.vendor.toLowerCase()}\0${entry.codename.toLowerCase()}`,
        entry,
      ]),
    );
    let checked = 0;
    for (const device of dataset.devices) {
      if (registryKeys.has(`${device.vendor}\0${device.codename}`)) continue;
      checked++;
      const entry = catalogByKey.get(
        `${device.vendor.toLowerCase()}\0${device.codename.toLowerCase()}`,
      );
      if (!entry) {
        issues.push(
          `device ${device.vendor}/${device.codename} is not in the raw Play catalogue`,
        );
        continue;
      }
      if (!device.name || !entry.names.includes(device.name)) {
        issues.push(
          `catalogue name mismatch for ${device.vendor}/${device.codename}: "${device.name ?? ""}" not in ${JSON.stringify(entry.names)}`,
        );
      }
    }
    checks.push(makeCheck("catalog-backing", checked, issues));
  }

  // Mappings target existing inventory rows and have a single key.
  {
    const issues: string[] = [];
    const romIds = new Set(dataset.roms.map((rom) => rom.id));
    const deviceKeys = new Set(
      dataset.devices.map((device) => `${device.vendor}\0${device.codename}`),
    );
    const mappingKeys = new Set<string>();
    for (const mapping of dataset.mappings) {
      const key = `${mapping.romId}\0${mapping.vendor}\0${mapping.codename}`;
      if (mappingKeys.has(key))
        issues.push(
          `duplicate mapping ${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
        );
      mappingKeys.add(key);
      if (!romIds.has(mapping.romId))
        issues.push(`mapping targets missing ROM ${mapping.romId}`);
      if (!deviceKeys.has(`${mapping.vendor}\0${mapping.codename}`)) {
        issues.push(
          `mapping targets missing device ${mapping.vendor}/${mapping.codename}`,
        );
      }
      if (!isHttpUrl(mapping.referenceUrl) && mapping.referenceUrl !== null) {
        issues.push(
          `mapping ${mapping.romId}/${mapping.vendor}/${mapping.codename} has invalid reference URL`,
        );
      }
    }
    for (const rom of dataset.roms) {
      if (rom.deviceCount !== rom.devices.length) {
        issues.push(
          `ROM ${rom.id} deviceCount ${rom.deviceCount} != devices list ${rom.devices.length}`,
        );
      }
      for (const device of rom.devices) {
        if (!deviceKeys.has(`${device.vendor}\0${device.codename}`)) {
          issues.push(
            `ROM ${rom.id} lists missing device ${device.vendor}/${device.codename}`,
          );
        }
      }
    }
    checks.push(makeCheck("mapping-index", dataset.mappings.length, issues));
  }

  // Every published value is backed by a normalized source record or a curated
  // rule, with the same wording and source. This is the core provenance check.
  {
    const issues: string[] = [];
    const hasRule = (
      rules: readonly {
        romId: string;
        status: string;
        summary: string;
        sourceUrl: string;
        verifiedAt: string;
        scope: string;
      }[],
      mapping: Mapping,
      statement: {
        status: string;
        summary: string;
        sourceUrl: string;
        verifiedAt: string;
        scope: string;
      },
    ) =>
      rules.some(
        (rule) =>
          rule.romId === mapping.romId &&
          rule.status === statement.status &&
          rule.summary === statement.summary &&
          rule.sourceUrl === statement.sourceUrl &&
          rule.verifiedAt === statement.verifiedAt &&
          rule.scope === statement.scope,
      );

    for (const mapping of dataset.mappings) {
      const key = recordKey(mapping.romId, mapping.vendor, mapping.codename);
      const records = provenanceIndex.get(key) ?? [];
      const where = `${mapping.romId}/${mapping.vendor}/${mapping.codename}`;
      if (records.length === 0) {
        issues.push(`${where}: no normalized record backs this mapping`);
        continue;
      }
      if (mapping.build) {
        if (
          mapping.build.date !== null &&
          !records.some(
            (record) =>
              record.hasBuild && record.buildDate === mapping.build?.date,
          )
        ) {
          issues.push(
            `${where}: build date ${mapping.build.date} is not in any source record`,
          );
        }
        if (
          mapping.build.securityPatch !== null &&
          !records.some(
            (record) =>
              record.hasBuild &&
              record.securityPatch === mapping.build?.securityPatch &&
              (mapping.build?.date === null ||
                record.buildDate === mapping.build?.date),
          )
        ) {
          issues.push(
            `${where}: security patch ${mapping.build.securityPatch} is not backed by a matching build`,
          );
        }
        if (
          mapping.build.androidVersion !== null &&
          !records.some(
            (record) =>
              record.hasBuild &&
              record.androidVersion === mapping.build?.androidVersion &&
              (mapping.build?.date === null ||
                record.buildDate === mapping.build?.date),
          )
        ) {
          issues.push(
            `${where}: Android version ${mapping.build.androidVersion} is not backed by a matching build`,
          );
        }
      }
      if (
        mapping.buildKind !== "unknown" &&
        !records.some((record) => record.buildKind === mapping.buildKind)
      ) {
        issues.push(
          `${where}: build kind ${mapping.buildKind} is not in any source record`,
        );
      }
      if (mapping.lifecycle) {
        if (
          !records.some(
            (record) =>
              record.lifecycle?.status === mapping.lifecycle?.status &&
              record.lifecycle?.summary === mapping.lifecycle?.summary &&
              record.lifecycle?.sourceUrl === mapping.lifecycle?.sourceUrl,
          )
        ) {
          issues.push(
            `${where}: lifecycle statement is not in any source record`,
          );
        }
      }
      if (mapping.relock) {
        if (mapping.relock.scope === "device") {
          if (
            !records.some(
              (record) =>
                record.relock?.status === mapping.relock?.status &&
                record.relock?.summary === mapping.relock?.summary &&
                record.relock?.sourceUrl === mapping.relock?.sourceUrl,
            )
          ) {
            issues.push(
              `${where}: device relock statement is not in any source record`,
            );
          }
        } else if (!hasRule(RELOCK_RULES, mapping, mapping.relock)) {
          issues.push(
            `${where}: ROM-wide relock statement has no matching curated rule`,
          );
        }
      }
      if (mapping.verifiedBoot) {
        if (!hasRule(VERIFIED_BOOT_RULES, mapping, mapping.verifiedBoot)) {
          issues.push(
            `${where}: verified-boot statement has no matching curated rule`,
          );
        }
      }
      if (
        mapping.referenceUrl !== null &&
        !records.some(
          (record) =>
            record.referenceUrl === mapping.referenceUrl ||
            (record.referenceUrl !== null &&
              referenceFallbackFor(record.referenceUrl) ===
                mapping.referenceUrl),
        )
      ) {
        issues.push(`${where}: reference URL is not in any source record`);
      }
    }
    checks.push(
      makeCheck("mapping-provenance", dataset.mappings.length, issues),
    );
  }

  // Date and ordering contradictions.
  {
    const issues: string[] = [];
    let checked = 0;
    for (const mapping of dataset.mappings) {
      checked++;
      const where = `${mapping.romId}/${mapping.vendor}/${mapping.codename}`;
      if (mapping.build) {
        if (mapping.build.date !== null) {
          if (!isIsoDate(mapping.build.date)) {
            issues.push(`${where}: invalid build date ${mapping.build.date}`);
          } else if (mapping.build.date > generatedDate) {
            issues.push(
              `${where}: build date ${mapping.build.date} is after dataset date ${generatedDate}`,
            );
          }
        }
        if (mapping.build.securityPatch !== null) {
          if (!isIsoDate(mapping.build.securityPatch)) {
            issues.push(
              `${where}: invalid security patch ${mapping.build.securityPatch}`,
            );
          } else if (
            mapping.build.date !== null &&
            mapping.build.securityPatch > mapping.build.date
          ) {
            issues.push(
              `${where}: security patch ${mapping.build.securityPatch} is after build date ${mapping.build.date}`,
            );
          }
        }
        if (
          mapping.build.androidVersion !== null &&
          mapping.build.androidVersion.trim() === ""
        ) {
          issues.push(`${where}: empty Android version`);
        }
      }
      for (const [label, statement] of [
        ["relock", mapping.relock],
        ["verified boot", mapping.verifiedBoot],
      ] as const) {
        if (statement && !isIsoDate(statement.verifiedAt)) {
          issues.push(
            `${where}: invalid ${label} verifiedAt ${statement.verifiedAt}`,
          );
        }
      }
    }
    checks.push(makeCheck("date-consistency", checked, issues));
  }

  // Source-read dates: device-scoped statements must carry the date their
  // source was last read, not a hardcoded date.
  if (sourceHealth) {
    const issues: string[] = [];
    const readDateByRom = new Map<string, string>();
    const byRom = new Map<string, string[]>();
    for (const entry of sourceHealth) {
      if (!entry.lastSuccessAt) continue;
      const list = byRom.get(entry.id) ?? [];
      list.push(entry.lastSuccessAt);
      byRom.set(entry.id, list);
    }
    for (const [romId, dates] of byRom) {
      dates.sort();
      readDateByRom.set(romId, dates.at(-1)!.slice(0, 10));
    }
    for (const mapping of dataset.mappings) {
      if (mapping.relock?.scope !== "device") continue;
      const expected = readDateByRom.get(mapping.romId);
      if (!expected) {
        issues.push(
          `${mapping.romId}/${mapping.vendor}/${mapping.codename}: device relock has no source health date`,
        );
      } else if (mapping.relock.verifiedAt !== expected) {
        issues.push(
          `${mapping.romId}/${mapping.vendor}/${mapping.codename}: relock verifiedAt ${mapping.relock.verifiedAt} != source read ${expected}`,
        );
      }
    }
    checks.push(
      makeCheck(
        "relock-source-date",
        dataset.mappings.filter((mapping) => mapping.relock?.scope === "device")
          .length,
        issues,
      ),
    );
  }

  // Citations: well-formed, not known dead, and observed ledger has no dead
  // entries. Blocked/unprobed URLs are reported as coverage warnings.
  {
    const issues: string[] = [];
    const observedEntries = observed?.entries ?? [];
    const observedByUrl = new Map(
      observedEntries.map((entry) => [entry.url, entry]),
    );
    for (const mapping of dataset.mappings) {
      if (mapping.referenceUrl === null) continue;
      const where = `${mapping.romId}/${mapping.vendor}/${mapping.codename}`;
      if (!isHttpUrl(mapping.referenceUrl)) {
        issues.push(`${where}: malformed reference URL`);
      }
      if (deadReferences.has(mapping.referenceUrl)) {
        issues.push(
          `${where}: published dead reference ${mapping.referenceUrl}`,
        );
      }
      const state = observedByUrl.get(mapping.referenceUrl);
      if (state?.state === "dead") {
        issues.push(
          `${where}: observed reference is dead ${mapping.referenceUrl}`,
        );
      }
    }
    checks.push(
      makeCheck("reference-integrity", dataset.mappings.length, issues),
    );
  }

  // Vendor support rows must point at existing devices with valid fields.
  {
    const issues: string[] = [];
    const deviceKeys = new Set(
      dataset.devices.map((device) => `${device.vendor}\0${device.codename}`),
    );
    const seen = new Set<string>();
    for (const support of dataset.vendorSupport) {
      const key = `${support.vendor}\0${support.codename}`;
      const where = `${support.vendor}/${support.codename}`;
      if (seen.has(key)) issues.push(`duplicate vendor support row ${where}`);
      seen.add(key);
      if (!deviceKeys.has(key))
        issues.push(`vendor support references missing device ${where}`);
      if (!isIsoDate(support.endsAt))
        issues.push(`${where}: invalid support end date ${support.endsAt}`);
      if (!isIsoDate(support.checkedAt))
        issues.push(`${where}: invalid checkedAt ${support.checkedAt}`);
      if (!isHttpUrl(support.sourceUrl))
        issues.push(`${where}: invalid source URL`);
    }
    checks.push(
      makeCheck("vendor-support", dataset.vendorSupport.length, issues),
    );
  }

  // Upstream roster commit dates are optional, but when present their shape is
  // strict and the date cannot come from the future.
  {
    const issues: string[] = [];
    for (const rom of dataset.roms) {
      if (rom.rosterUpdatedAt === null && rom.rosterUrl === null) continue;
      if (rom.rosterUpdatedAt === null) {
        issues.push(`${rom.id}: rosterUrl is set without rosterUpdatedAt`);
      } else if (!isIsoDate(rom.rosterUpdatedAt)) {
        issues.push(
          `${rom.id}: invalid rosterUpdatedAt ${rom.rosterUpdatedAt}`,
        );
      } else if (rom.rosterUpdatedAt > generatedDate) {
        issues.push(
          `${rom.id}: rosterUpdatedAt ${rom.rosterUpdatedAt} is after dataset date ${generatedDate}`,
        );
      }
      if (!isHttpUrl(rom.rosterUrl)) {
        issues.push(`${rom.id}: invalid rosterUrl`);
      }
    }
    checks.push(makeCheck("roster-freshness", dataset.roms.length, issues));
  }

  // Bootloader policies are curated vendor-level statements.
  {
    const issues: string[] = [];
    const seen = new Set<string>();
    for (const policy of dataset.bootloaderPolicies) {
      if (seen.has(policy.vendor))
        issues.push(`duplicate bootloader policy ${policy.vendor}`);
      seen.add(policy.vendor);
      if (!isIsoDate(policy.verifiedAt))
        issues.push(
          `${policy.vendor}: invalid verifiedAt ${policy.verifiedAt}`,
        );
      if (!isHttpUrl(policy.sourceUrl))
        issues.push(`${policy.vendor}: invalid source URL`);
      if (policy.conditions.length === 0)
        issues.push(`${policy.vendor}: no conditions recorded`);
    }
    checks.push(
      makeCheck(
        "bootloader-policies",
        dataset.bootloaderPolicies.length,
        issues,
      ),
    );
  }

  // Metrics.
  const totalMappings = dataset.mappings.length;
  const coverage: AccuracyReport["metrics"]["coverage"] = {
    buildDate: {
      count: dataset.mappings.filter((mapping) => mapping.build?.date).length,
      total: totalMappings,
      pct: 0,
    },
    securityPatch: {
      count: dataset.mappings.filter((mapping) => mapping.build?.securityPatch)
        .length,
      total: totalMappings,
      pct: 0,
    },
    androidVersion: {
      count: dataset.mappings.filter((mapping) => mapping.build?.androidVersion)
        .length,
      total: totalMappings,
      pct: 0,
    },
    relockSupported: {
      count: dataset.mappings.filter(
        (mapping) => mapping.relock?.status === "supported",
      ).length,
      total: totalMappings,
      pct: 0,
    },
    relockUnsupported: {
      count: dataset.mappings.filter(
        (mapping) => mapping.relock?.status === "unsupported",
      ).length,
      total: totalMappings,
      pct: 0,
    },
    verifiedBoot: {
      count: dataset.mappings.filter((mapping) => mapping.verifiedBoot !== null)
        .length,
      total: totalMappings,
      pct: 0,
    },
    buildKindStated: {
      count: dataset.mappings.filter(
        (mapping) => mapping.buildKind !== "unknown",
      ).length,
      total: totalMappings,
      pct: 0,
    },
    lifecycleUnsupported: {
      count: dataset.mappings.filter(
        (mapping) => mapping.lifecycle?.status === "unsupported",
      ).length,
      total: totalMappings,
      pct: 0,
    },
    evidence: {
      count: dataset.mappings.filter(
        (mapping) =>
          Boolean(mapping.build?.date) ||
          mapping.relock !== null ||
          mapping.verifiedBoot !== null,
      ).length,
      total: totalMappings,
      pct: 0,
    },
  };
  for (const value of Object.values(coverage)) {
    value.pct = pct(value.count, value.total);
  }

  const observedEntries = observed?.entries ?? [];
  const observedStates = new Map<string, string>();
  for (const entry of observedEntries)
    observedStates.set(entry.url, entry.state);
  const publishedObservedUrls = new Set(
    dataset.mappings
      .filter(
        (mapping) =>
          mapping.referenceKind === "observed" && mapping.referenceUrl,
      )
      .map((mapping) => mapping.referenceUrl!),
  );
  let observedOk = 0;
  let observedBlocked = 0;
  let observedUnprobed = 0;
  const blockedUnexpected: string[] = [];
  const unprobedUnexpected: string[] = [];
  let observedBlockedExpected = 0;
  let observedUnprobedExpected = 0;
  for (const url of publishedObservedUrls) {
    const state = observedStates.get(url);
    if (state === "ok") {
      observedOk++;
      continue;
    }
    const expectedHost = isObservedBlockedHost(url);
    if (state === undefined) {
      observedUnprobed++;
      if (expectedHost) observedUnprobedExpected++;
      else unprobedUnexpected.push(url);
    } else {
      observedBlocked++;
      if (expectedHost) observedBlockedExpected++;
      else blockedUnexpected.push(url);
    }
  }

  const registryKeys = new Set(
    dataset.registry.map((entry) => `${entry.vendor}\0${entry.codename}`),
  );
  const nameGroups = new Map<string, number>();
  for (const device of dataset.devices) {
    const key = (device.name ?? "").trim().toLowerCase();
    if (!key) continue;
    nameGroups.set(key, (nameGroups.get(key) ?? 0) + 1);
  }
  const nameCollisionDevices = [...nameGroups.values()]
    .filter((count) => count > 1)
    .reduce((sum, count) => sum + count, 0);

  // Cross-vendor rows that share a codename and a model name are reported,
  // not merged: generic TV retail brands are distinct products by policy,
  // while a non-generic collision deserves review.
  const genericTvName =
    /\b(?:smart|android|uhd|4k|2k|tv|television)\b|smart\s*tv/i;
  const devicesByCodename = new Map<string, BrowseDevice[]>();
  for (const device of dataset.devices) {
    const key = device.codename.toLowerCase();
    const list = devicesByCodename.get(key) ?? [];
    list.push(device);
    devicesByCodename.set(key, list);
  }
  let duplicateLikePairs = 0;
  let genericTvDuplicatePairs = 0;
  let acceptedDuplicateLikePairs = 0;
  for (const [codename, devices] of devicesByCodename) {
    if (devices.length < 2) continue;
    const accepted = isAcceptedDuplicateCodename(codename);
    for (let i = 0; i < devices.length; i++) {
      for (let j = i + 1; j < devices.length; j++) {
        const left = devices[i]!;
        const right = devices[j]!;
        if (left.vendor === right.vendor) continue;
        const a = comparableName(left.name);
        const b = comparableName(right.name);
        if (!a || !b) continue;
        if (!(a === b || a.includes(b) || b.includes(a))) continue;
        duplicateLikePairs++;
        if (genericTvName.test(`${left.name ?? ""} ${right.name ?? ""}`)) {
          genericTvDuplicatePairs++;
        } else if (accepted) {
          acceptedDuplicateLikePairs++;
        }
      }
    }
  }
  const otherDuplicateLikePairs =
    duplicateLikePairs - genericTvDuplicatePairs - acceptedDuplicateLikePairs;

  const mappingsMissingReference = dataset.mappings.filter(
    (mapping) => mapping.referenceUrl === null,
  ).length;
  const deadKnown = new Set([
    ...deadReferences,
    ...observedEntries
      .filter((entry) => entry.state === "dead")
      .map((entry) => entry.url),
  ]).size;

  const nameGaps = registryReport?.summary.nameGaps ?? 0;
  if (nameGaps > 0) {
    warnings.push(`${nameGaps} curated name gap(s) still need review`);
  }
  if (mappingsMissingReference > 0) {
    warnings.push(`${mappingsMissingReference} mapping(s) have no citation`);
  }
  if (blockedUnexpected.length > 0) {
    warnings.push(
      `${blockedUnexpected.length} published observed citation(s) are blocked from automated checks on unexpected host(s)`,
    );
  }
  if (unprobedUnexpected.length > 0) {
    warnings.push(
      `${unprobedUnexpected.length} published observed citation(s) on unexpected host(s) are awaiting a ledger check`,
    );
  }
  if (otherDuplicateLikePairs > 0) {
    warnings.push(
      `${otherDuplicateLikePairs} non-generic cross-vendor duplicate-like pair(s) need review (plus ${genericTvDuplicatePairs} generic TV pairs kept as distinct retail brands)`,
    );
  }

  const sampleSize = input.sampleSize ?? 8;
  return {
    generatedAt: new Date().toISOString(),
    dataset: {
      generatedAt: dataset.meta.generatedAt,
      contentHash: dataset.meta.contentHash,
      devices: dataset.devices.length,
      mappings: dataset.mappings.length,
      roms: dataset.roms.length,
      normalizedRecords: normalized.length,
    },
    checks,
    warnings,
    metrics: {
      coverage,
      references: {
        mappingsMissing: mappingsMissingReference,
        mappingsObserved: dataset.mappings.filter(
          (mapping) => mapping.referenceKind === "observed",
        ).length,
        mappingsDerived: dataset.mappings.filter(
          (mapping) => mapping.referenceKind === "derived",
        ).length,
        observedOk,
        observedBlocked,
        observedUnprobed,
        observedBlockedExpected,
        observedUnprobedExpected,
        deadReferencesKnown: deadKnown,
      },
      devices: {
        total: dataset.devices.length,
        named: dataset.devices.filter((device) => device.name !== null).length,
        curated: dataset.registry.length,
        catalogBacked:
          dataset.devices.length -
          dataset.devices.filter((device) =>
            registryKeys.has(`${device.vendor}\0${device.codename}`),
          ).length,
        vendors: new Set(dataset.devices.map((device) => device.vendor)).size,
        nameCollisionDevices,
        duplicateLikePairs,
        genericTvDuplicatePairs,
        acceptedDuplicateLikePairs,
        otherDuplicateLikePairs,
      },
      nameGaps,
    },
    samples: buildSamples(dataset, sampleSize),
  };
}
