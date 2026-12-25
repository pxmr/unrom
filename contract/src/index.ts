import { z } from "zod";

// Response shapes are frozen: an extra field is a contract change, not noise.
// `.strict()` makes the runtime validator say so instead of stripping it.
const strict = <Shape extends z.ZodRawShape>(shape: Shape) =>
  z.object(shape).strict();

// Formats are part of the contract: a date is not any string, and a citation
// is a URL. The OpenAPI document carries these as JSON Schema `format` too.
const isoDate = z.iso.date();
const isoDateTime = z.iso.datetime();
const uri = z.url();

// The contract is the single source of truth for the API and export shapes.
// Every interface below is an inferred schema, so a field addition updates the
// TypeScript type, the runtime validator and the OpenAPI document together.
// `.describe()` is where a field's meaning survives into the OpenAPI document.

export const metaSchema = strict({
  generatedAt: isoDateTime.describe("When the dataset was built (ISO 8601)."),
  contentHash: z
    .string()
    .describe("Changes whenever the baked dataset changes."),
});
export type Meta = z.infer<typeof metaSchema>;

/** Which property filter a browse row satisfied, and the facts behind it. */
export const deviceFilterKindSchema = z.enum(["relock", "updated", "hardened"]);
export type DeviceFilterKind = z.infer<typeof deviceFilterKindSchema>;

export const deviceMatchSourceSchema = strict({
  label: z
    .string()
    .describe("The fact the link checks, e.g. `relock`, `patches`, `builds`."),
  url: uri,
});
export type DeviceMatchSource = z.infer<typeof deviceMatchSourceSchema>;

export const deviceMatchSchema = strict({
  filter: deviceFilterKindSchema,
  romId: z.string(),
  romName: z.string(),
  facts: z
    .array(z.string())
    .describe("The facts that qualified the pair, in the source's terms."),
  sources: z
    .array(deviceMatchSourceSchema)
    .describe("Empty when the fact has no single page to check."),
});
export type DeviceMatch = z.infer<typeof deviceMatchSchema>;

export const deviceSummarySchema = strict({
  vendor: z.string(),
  codename: z.string(),
  name: z.string().nullable(),
  romCount: z.number(),
});
export type DeviceSummary = z.infer<typeof deviceSummarySchema>;

/**
 * How a citation was obtained. `observed` means the source itself named the
 * URL; `derived` means it was built from the codename and is not evidence of
 * the page existing.
 */
export const referenceKindSchema = z.enum(["observed", "derived"]);
export type ReferenceKind = z.infer<typeof referenceKindSchema>;

/**
 * Whether the source states that this build is the project's own. `unknown`
 * means the source publishes no such statement, not that it is unofficial.
 */
export const buildKindSchema = z.enum(["official", "unofficial", "unknown"]);
export type BuildKind = z.infer<typeof buildKindSchema>;

/**
 * What the newest published build for a device reports. Both dates are
 * `YYYY-MM-DD`; `null` means the source does not publish that fact, never that
 * it is missing upstream.
 */
export const buildInfoSchema = strict({
  date: isoDate
    .nullable()
    .describe("Date of the newest build the source lists for this device."),
  securityPatch: isoDate
    .nullable()
    .describe("Security patch level that build reports."),
  androidVersion: z
    .string()
    .nullable()
    .describe(
      "Android version the build reports, e.g. `17`; null when the source does not publish one.",
    ),
});
export type BuildInfo = z.infer<typeof buildInfoSchema>;

/**
 * Whether the project still lists this device as supported, in its own words.
 * A pair-level fact: another ROM may still support the same device. Null when
 * the source makes no lifecycle statement.
 */
export const lifecycleInfoSchema = strict({
  status: z.enum(["supported", "unsupported", "unknown"]),
  summary: z
    .string()
    .describe(
      "The source's wording, so the claim is not collapsed to a boolean.",
    ),
  sourceUrl: uri,
});
export type LifecycleInfo = z.infer<typeof lifecycleInfoSchema>;

/**
 * Whether the bootloader can be locked again after this ROM is installed, in
 * the project's own words. `scope` says whether the statement is about this
 * device (`device`) or about every device the ROM supports (`rom`).
 */
export const relockInfoSchema = strict({
  status: z.enum(["supported", "unsupported", "unknown"]),
  summary: z
    .string()
    .describe(
      "The source's wording, so the claim is not collapsed to a boolean.",
    ),
  sourceUrl: uri,
  verifiedAt: isoDate,
  scope: z.enum(["rom", "device"]),
});
export type RelockInfo = z.infer<typeof relockInfoSchema>;

/**
 * Whether the project documents verified boot for its builds. A pair fact with
 * the same shape as relocking, but a different question: relocking is about the
 * bootloader accepting the ROM's keys, verified boot about the firmware and OS
 * images being checked before use.
 */
export const verifiedBootInfoSchema = strict({
  status: z.enum(["supported", "unsupported", "unknown"]),
  summary: z
    .string()
    .describe(
      "The project's wording, so the claim is not collapsed to a boolean.",
    ),
  sourceUrl: uri,
  verifiedAt: isoDate,
  scope: z.enum(["rom", "device"]),
});
export type VerifiedBootInfo = z.infer<typeof verifiedBootInfoSchema>;

/** A project-level statement about its builds, with the page that states it. */
export const hardeningStatementSchema = strict({
  summary: z.string(),
  sourceUrl: uri,
  verifiedAt: isoDate,
});
export type HardeningStatement = z.infer<typeof hardeningStatementSchema>;

/**
 * What a project documents about its own builds: the security updates they
 * include and the exploit protections they ship. Project-level facts, applied
 * to a pair only when the pair also documents relocking.
 */
export const hardeningInfoSchema = strict({
  patches: hardeningStatementSchema,
  mitigations: hardeningStatementSchema,
});
export type HardeningInfo = z.infer<typeof hardeningInfoSchema>;

/** Whether the project still ships builds. */
export const romStatusSchema = z.enum(["active", "discontinued", "unknown"]);
export type RomStatus = z.infer<typeof romStatusSchema>;

export const romSupportSchema = strict({
  id: z.string(),
  name: z.string(),
  referenceUrl: uri.nullable(),
  referenceKind: referenceKindSchema,
  inheritedFrom: z
    .string()
    .nullable()
    .describe(
      "Set when the ROM supports this device via a covering build target.",
    ),
  build: buildInfoSchema
    .nullable()
    .describe(
      "Null when the source publishes no build metadata for this device.",
    ),
  buildKind: buildKindSchema,
  lifecycle: lifecycleInfoSchema
    .nullable()
    .describe(
      "Null when the source makes no lifecycle statement about this pairing.",
    ),
  relock: relockInfoSchema
    .nullable()
    .describe("Null when no project statement covers this ROM on this device."),
  verifiedBoot: verifiedBootInfoSchema
    .nullable()
    .describe(
      "Null when no project statement covers verified boot for this pair.",
    ),
  hardened: z
    .boolean()
    .describe(
      "The project documents security updates and exploit protections, and the pair documents relocking.",
    ),
  hardening: hardeningInfoSchema
    .nullable()
    .describe(
      "The project's own hardening statements, when it publishes them.",
    ),
  status: romStatusSchema,
  installUrl: uri
    .nullable()
    .describe(
      "The install guide the project publishes for this device; null when the project has none. unrom links it and never reproduces the steps.",
    ),
  projectInstallUrl: uri
    .nullable()
    .describe(
      "The project-wide install guide, for projects that publish one guide for every device instead of a page per codename. Null when none is recorded.",
    ),
});
export type RomSupport = z.infer<typeof romSupportSchema>;

/** How much of a vendor's current lineup a policy is meant to cover. */
export const bootloaderPolicyScopeSchema = z.enum([
  "all",
  "most",
  "some",
  "unknown",
]);
export type BootloaderPolicyScope = z.infer<typeof bootloaderPolicyScopeSchema>;

/** A vendor's official position on unlocking its devices' bootloaders. */
export const bootloaderPolicyStatusSchema = z.enum([
  "supported",
  "conditional",
  "unsupported",
  "unknown",
]);
export type BootloaderPolicyStatus = z.infer<
  typeof bootloaderPolicyStatusSchema
>;

/** The vendor's stated end of support for one device model. */
export const vendorSupportSchema = strict({
  endsAt: isoDate.describe(
    "`YYYY-MM-DD`, the last date the vendor states security support.",
  ),
  sourceUrl: uri.describe("The vendor page that states the date."),
  checkedAt: isoDate.describe("When the vendor-support snapshot was fetched."),
});
export type VendorSupport = z.infer<typeof vendorSupportSchema>;

/** A vendor support date keyed to the device it belongs to, for the export. */
export const vendorSupportRecordSchema = vendorSupportSchema.extend({
  vendor: z.string(),
  codename: z.string(),
});
export type VendorSupportRecord = z.infer<typeof vendorSupportRecordSchema>;

/** A device-specific bootloader-unlock statement from a project source. */
export const deviceBootloaderUnlockSchema = strict({
  status: bootloaderPolicyStatusSchema,
  summary: z
    .string()
    .describe("The source's own wording about this device's bootloader."),
  sourceName: z.string().describe("The project source, e.g. `LineageOS wiki`."),
  sourceUrl: uri.describe("The device page that states the fact."),
  guideUrl: uri
    .nullable()
    .describe(
      "An external device-specific unlock guide linked by the source; null when the source links none.",
    ),
  checkedAt: isoDate.describe("When the source was read."),
});
export type DeviceBootloaderUnlock = z.infer<
  typeof deviceBootloaderUnlockSchema
>;

/** A device bootloader-unlock statement keyed to the device, for the export. */
export const deviceBootloaderUnlockRecordSchema =
  deviceBootloaderUnlockSchema.extend({
    vendor: z.string(),
    codename: z.string(),
  });
export type DeviceBootloaderUnlockRecord = z.infer<
  typeof deviceBootloaderUnlockRecordSchema
>;

export const deviceDetailSchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  name: z.string().nullable(),
  names: z
    .array(z.string())
    .describe("Every canonical model name for this codename."),
  aliases: z.array(z.string()),
  group: z
    .array(z.string())
    .describe(
      "Every codename a single build is valid for, including this one.",
    ),
  roms: z.array(romSupportSchema),
  bootloaderUnlock: deviceBootloaderUnlockSchema
    .nullable()
    .describe(
      "A device-specific bootloader-unlock statement from a project source; null when no source states one.",
    ),
  vendorSupport: vendorSupportSchema
    .nullable()
    .describe(
      "The vendor's stated support end; null when no vendor page states one.",
    ),
  confidence: z
    .enum(["verified", "inferred", "manual", "unverified"])
    .nullable()
    .describe(
      "How well source data backs the curated names; null when uncurated.",
    ),
  sources: z
    .array(z.string())
    .describe("ROM ids whose reported names match the curated names."),
});
export type DeviceDetail = z.infer<typeof deviceDetailSchema>;

/**
 * One device–ROM option: the atomic fact the compatibility index lists. The
 * same facts as a `RomSupport`, with the device and ROM names attached so the
 * option can stand alone in a list.
 */
export const deviceOptionSchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  name: z.string().nullable(),
  romId: z.string(),
  romName: z.string(),
  romStatus: romStatusSchema,
  build: buildInfoSchema
    .nullable()
    .describe("Null when the source publishes no build metadata."),
  buildKind: buildKindSchema,
  lifecycle: lifecycleInfoSchema
    .nullable()
    .describe(
      "Null when the source makes no lifecycle statement about this pairing.",
    ),
  relock: relockInfoSchema
    .nullable()
    .describe("Null when no project statement covers this ROM on this device."),
  verifiedBoot: verifiedBootInfoSchema
    .nullable()
    .describe(
      "Null when no project statement covers verified boot for this pair.",
    ),
  inheritedFrom: z
    .string()
    .nullable()
    .describe("Set when the build is inherited from a sibling codename."),
  referenceUrl: uri
    .nullable()
    .describe("The page that reports this option, when one is recorded."),
  hardened: z
    .boolean()
    .describe(
      "Documented security updates and exploit protections, on a relockable pair.",
    ),
  hardening: hardeningInfoSchema
    .nullable()
    .describe(
      "The project's own hardening statements, when it publishes them.",
    ),
});
export type DeviceOption = z.infer<typeof deviceOptionSchema>;

/**
 * Vendor-level only. A device can still differ by carrier, region, model
 * variant, or firmware; the conditions carry those caveats.
 */
export const bootloaderPolicySchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  status: bootloaderPolicyStatusSchema,
  scope: bootloaderPolicyScopeSchema,
  summary: z.string(),
  conditions: z.array(z.string()),
  sourceUrl: uri,
  verifiedAt: isoDate.describe(
    "Date the vendor source was last checked, ISO `YYYY-MM-DD`.",
  ),
});
export type BootloaderPolicy = z.infer<typeof bootloaderPolicySchema>;

/** A curated `(vendor, codename)` → model name mapping. */
export const registryConfidenceSchema = z.enum([
  "verified",
  "inferred",
  "manual",
  "unverified",
]);
export type RegistryConfidence = z.infer<typeof registryConfidenceSchema>;

export const registryEntrySchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  name: z.string().nullable(),
  names: z
    .array(z.string())
    .describe("Every curated model name for this codename."),
  supported: z
    .boolean()
    .describe("Whether the device appears in the current ROM coverage data."),
  confidence: registryConfidenceSchema,
  sources: z
    .array(z.string())
    .describe("ROM ids whose reported names match the curated names."),
});
export type RegistryEntry = z.infer<typeof registryEntrySchema>;

export const romChipSchema = strict({
  id: z.string(),
  name: z.string(),
});
export type RomChip = z.infer<typeof romChipSchema>;

export const browseDeviceSchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  name: z.string().nullable(),
  names: z
    .array(z.string())
    .describe("Every canonical model name for this codename."),
  aliases: z.array(z.string()),
  group: z
    .array(z.string())
    .describe("Every codename one build is valid for, including this one."),
  roms: z.array(romChipSchema),
  match: z
    .array(deviceMatchSchema)
    .describe(
      "Why this row matched the active property filter; empty otherwise.",
    ),
  confidence: registryConfidenceSchema
    .nullable()
    .describe(
      "How well source data backs the curated names; null when uncurated.",
    ),
});
export type BrowseDevice = z.infer<typeof browseDeviceSchema>;

export const romSummarySchema = strict({
  id: z.string(),
  name: z.string(),
  status: romStatusSchema,
  deviceCount: z.number(),
});
export type RomSummary = z.infer<typeof romSummarySchema>;

/** Counts and top devices for the home page, without the full catalogue. */
export const summarySchema = strict({
  deviceCount: z.number(),
  brandCount: z.number(),
  romCount: z.number(),
  coveredRomCount: z.number().describe("ROMs with at least one device build."),
  topDevices: z
    .array(browseDeviceSchema)
    .describe("Highest ROM-count devices, already sorted."),
});
export type Summary = z.infer<typeof summarySchema>;

/**
 * A device ranked by how many projects still build for it, rather than by the
 * full support count (which includes dormant ports). One row per device.
 */
export const currentSupportDeviceSchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  name: z.string().nullable(),
  romCount: z
    .number()
    .describe("Distinct active projects with a build in the last 90 days."),
});
export type CurrentSupportDevice = z.infer<typeof currentSupportDeviceSchema>;

/**
 * A device ordered by the support each project documents for itself, not by
 * the raw number of projects. Counts are distinct active projects with a build
 * in the last 90 days; `updated30` narrows that to the last 30 days.
 * `latestPatch` is the newest security patch level any current project reports.
 */
export const supportRankingDeviceSchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  name: z.string().nullable(),
  updated30: z
    .number()
    .describe("Distinct active projects with a build in the last 30 days."),
  updated90: z
    .number()
    .describe("Distinct active projects with a build in the last 90 days."),
  hardened: z
    .number()
    .describe("Current projects that document hardening and relocking."),
  relock: z.number().describe("Current projects that document relocking."),
  latestPatch: isoDate
    .nullable()
    .describe(
      "Newest security patch level the current projects report, if any.",
    ),
  newestBuild: isoDate
    .nullable()
    .describe("Newest build date the current projects report."),
});
export type SupportRankingDevice = z.infer<typeof supportRankingDeviceSchema>;

/**
 * One device's newest build, for the home page's freshness list. One row per
 * device: when several projects report the same newest date, the first ROM by
 * name carries it.
 */
export const recentBuildSchema = strict({
  romId: z.string(),
  romName: z.string(),
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  deviceName: z.string().nullable(),
  buildDate: isoDate.describe(
    "`YYYY-MM-DD`; the newest build the source lists for the device.",
  ),
  securityPatch: isoDate
    .nullable()
    .describe("Security patch level that build reports, `YYYY-MM-DD`."),
});
export type RecentBuild = z.infer<typeof recentBuildSchema>;

export const brandSummarySchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  deviceCount: z.number(),
  withRoms: z
    .number()
    .describe(
      "Devices with at least one ROM build, directly or via a covered variant.",
    ),
});
export type BrandSummary = z.infer<typeof brandSummarySchema>;

/** Grouped, capped results for the home and command-palette searches. */
export const letterSummarySchema = strict({
  letter: z
    .string()
    .describe(
      "Uppercase letter, `#` for names starting with a digit, or `other` for non-Latin and punctuation names.",
    ),
  deviceCount: z.number(),
  withRoms: z
    .number()
    .describe(
      "Devices with at least one ROM build, directly or via a covered variant.",
    ),
});
export type LetterSummary = z.infer<typeof letterSummarySchema>;

export const searchResponseSchema = strict({
  devices: z.array(browseDeviceSchema),
  brands: z.array(brandSummarySchema),
  roms: z.array(romSummarySchema),
  totals: strict({
    devices: z.number(),
    brands: z.number(),
    roms: z.number(),
  }),
});
export type SearchResponse = z.infer<typeof searchResponseSchema>;

/** The pipeline's record of one source behind a ROM. */
export const romSourceHealthSchema = strict({
  file: z
    .string()
    .describe(
      "Snapshot file the fetcher reads; the pipeline's name for the source.",
    ),
  lastSuccessAt: isoDateTime
    .nullable()
    .describe(
      "When the source last returned data, ISO 8601; null when it never has.",
    ),
  lastError: z
    .string()
    .nullable()
    .describe("The most recent failed attempt, cleared by a successful one."),
});
export type RomSourceHealth = z.infer<typeof romSourceHealthSchema>;

/** How current this ROM's builds are, across the devices it supports. */
export const romBuildSummarySchema = strict({
  newest: isoDate.describe(
    "Newest build date any of its devices reports, `YYYY-MM-DD`.",
  ),
  devicesWithBuild: z
    .number()
    .describe(
      "How many of its devices report a build date, out of `deviceCount`.",
    ),
  sourceUrl: uri
    .nullable()
    .describe(
      "Where the claim can be checked; null when the ROM publishes no feed.",
    ),
});
export type RomBuildSummary = z.infer<typeof romBuildSummarySchema>;

export const romDetailSchema = romSummarySchema.extend({
  tagline: z
    .string()
    .nullable()
    .describe(
      "A static description of the project; null when none is curated.",
    ),
  sourceUrl: uri
    .nullable()
    .describe(
      "The project's source host (its GitHub/GitLab page); null when none is recorded.",
    ),
  devices: z.array(deviceSummarySchema),
  rosterUpdatedAt: isoDate
    .nullable()
    .describe(
      "Date of the newest commit in the project's roster repository, `YYYY-MM-DD`; null when no upstream repository is tracked.",
    ),
  rosterUrl: uri
    .nullable()
    .describe(
      "The commit history page of the upstream roster repository, when tracked.",
    ),
  build: romBuildSummarySchema
    .nullable()
    .describe("Null when no device of this ROM reports build metadata."),
  sourceHealth: z
    .array(romSourceHealthSchema)
    .describe(
      "When the pipeline last reached each source behind this ROM. Empty for a tracked project with no fetchable source. A successful fetch says the roster was read, not that it changed.",
    ),
});
export type RomDetail = z.infer<typeof romDetailSchema>;

export const deviceVariantSchema = strict({
  vendor: z.string(),
  codename: z.string(),
  variantCodename: z.string(),
  source: z.string(),
  evidence: z.string(),
});
export type DeviceVariant = z.infer<typeof deviceVariantSchema>;

export const mappingSchema = strict({
  vendor: z.string(),
  vendorName: z.string(),
  codename: z.string(),
  deviceName: z.string().nullable(),
  romId: z.string(),
  romName: z.string(),
  referenceUrl: uri.nullable(),
  referenceKind: referenceKindSchema,
  reportedCodename: z.string().nullable(),
  build: buildInfoSchema
    .nullable()
    .describe(
      "Null when the source publishes no build metadata for this device.",
    ),
  buildKind: buildKindSchema,
  lifecycle: lifecycleInfoSchema
    .nullable()
    .describe(
      "Null when the source makes no lifecycle statement about this pairing.",
    ),
  relock: relockInfoSchema
    .nullable()
    .describe("Null when no project statement covers this ROM on this device."),
  verifiedBoot: verifiedBootInfoSchema
    .nullable()
    .describe(
      "Null when no project statement covers verified boot for this pair.",
    ),
});
export type Mapping = z.infer<typeof mappingSchema>;

// The OpenAPI document is generated from these, so a component cannot drift
// from the shape its TypeScript type promises. `$schema` is a draft marker, not
// part of a component; OpenAPI 3.1 already fixes the dialect.
function component(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, {
    target: "draft-2020-12",
  });
  return rest;
}

export const componentSchemas = {
  Meta: component(metaSchema),
  RomChip: component(romChipSchema),
  RomSupport: component(romSupportSchema),
  LifecycleInfo: component(lifecycleInfoSchema),
  HardeningStatement: component(hardeningStatementSchema),
  HardeningInfo: component(hardeningInfoSchema),
  BuildKind: component(buildKindSchema),
  DeviceOption: component(deviceOptionSchema),
  DeviceSummary: component(deviceSummarySchema),
  BrowseDevice: component(browseDeviceSchema),
  LetterSummary: component(letterSummarySchema),
  BrandSummary: component(brandSummarySchema),
  RomSummary: component(romSummarySchema),
  Summary: component(summarySchema),
  RecentBuild: component(recentBuildSchema),
  CurrentSupportDevice: component(currentSupportDeviceSchema),
  SupportRankingDevice: component(supportRankingDeviceSchema),
  SearchResponse: component(searchResponseSchema),
  DeviceDetail: component(deviceDetailSchema),
  BootloaderPolicy: component(bootloaderPolicySchema),
  RegistryEntry: component(registryEntrySchema),
  RomDetail: component(romDetailSchema),
  RomSourceHealth: component(romSourceHealthSchema),
  VendorSupport: component(vendorSupportSchema),
  Mapping: component(mappingSchema),
} as const;
