import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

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
  ACCURACY_REPORT_PATH,
  ACCURACY_REVIEWS_PATH,
  AUDIT_REPORT_PATH,
  DATA_DIR,
  JSON_PATH,
  NDJSON_PATH,
  OBSERVED_HEALTH_PATH,
  REFERENCE_OVERRIDES_PATH,
  REGISTRY_REPORT_PATH,
} from "../paths.ts";
import { readDeadReferences } from "../data/reference-overrides.ts";
import { readSourceHealth } from "../ingest/health.ts";
import { readObservedLedger } from "./observed.ts";
import { normalizedRomDeviceSchema } from "../normalized.ts";
import type { NormalizedRomDevice } from "../normalized.ts";
import {
  PLAY_DEVICES_FILE,
  parsePlayDevices,
} from "../sources/play-devices.ts";
import { selectCatalog } from "../sources/catalog.ts";
import { parseAllSources } from "../validate.ts";
import { auditAccuracy } from "./accuracy.ts";
import { verifyLiveSamples } from "./accuracy-live.ts";
import type { AccuracyReviews } from "./accuracy-live.ts";

interface DatasetFile {
  meta: Meta;
  devices: BrowseDevice[];
  vendorSupport: VendorSupportRecord[];
  bootloaderPolicies: BootloaderPolicy[];
  registry: RegistryEntry[];
  roms: RomDetail[];
  mappings: Mapping[];
  variants: DeviceVariant[];
}

interface AuditFile {
  checked: { records: number; devices: number };
  issues: unknown[];
}

interface RegistryReportFile {
  summary: { nameGaps: number; conflicts: number; suspicious: number };
  nameGaps: Array<{
    vendor: string;
    codename: string;
    curated: string[];
    observed: string[];
  }>;
}

const configuredSample = process.env.ACCURACY_SAMPLE;
const sampleSize =
  configuredSample === undefined ? 8 : Number(configuredSample);
if (!Number.isInteger(sampleSize) || sampleSize < 0) {
  console.error(
    `ACCURACY_SAMPLE must be a whole number, got ${configuredSample}`,
  );
  process.exit(2);
}

const [
  dataset,
  normalizedRaw,
  auditRaw,
  registryRaw,
  sourceHealth,
  observed,
  catalogRaw,
] = await Promise.all([
  readFile(JSON_PATH, "utf8").then((raw) => JSON.parse(raw) as DatasetFile),
  readFile(NDJSON_PATH, "utf8"),
  readFile(AUDIT_REPORT_PATH, "utf8").then(
    (raw) => JSON.parse(raw) as AuditFile,
  ),
  readFile(REGISTRY_REPORT_PATH, "utf8").then(
    (raw) => JSON.parse(raw) as RegistryReportFile,
  ),
  readSourceHealth(),
  readObservedLedger(OBSERVED_HEALTH_PATH),
  readFile(join(DATA_DIR, PLAY_DEVICES_FILE), "utf8"),
]);
const deadReferences = readDeadReferences(REFERENCE_OVERRIDES_PATH);

const normalized: NormalizedRomDevice[] = normalizedRaw
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => normalizedRomDeviceSchema.parse(JSON.parse(line)));

const snapshotRecords = await parseAllSources();
const catalog = selectCatalog(parsePlayDevices(catalogRaw)).entries;

const report = auditAccuracy({
  dataset,
  normalized,
  snapshotRecords,
  auditReport: auditRaw,
  sourceHealth,
  observed,
  deadReferences,
  catalog,
  registryReport: registryRaw,
  sampleSize,
});

let reviews: AccuracyReviews | null = null;
try {
  reviews = JSON.parse(
    await readFile(ACCURACY_REVIEWS_PATH, "utf8"),
  ) as AccuracyReviews;
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const liveEnabled =
  process.argv.includes("--live") || process.env.ACCURACY_LIVE === "1";
const live = liveEnabled
  ? await verifyLiveSamples(report.samples, dataset.mappings, reviews)
  : undefined;
const output = live ? { ...report, live } : report;

await writeFile(
  ACCURACY_REPORT_PATH,
  JSON.stringify(output, null, 2) + "\n",
  "utf8",
);

const failed = report.checks.filter((check) => !check.passed);
for (const check of failed) {
  console.log(
    `✗ ${check.name}: ${check.issueCount} of ${check.checked} check(s) failed`,
  );
  for (const issue of check.issues.slice(0, 5)) {
    console.log(`  ${issue}`);
  }
  if (check.issueCount > 5) {
    console.log(`  … ${check.issueCount - 5} more in the report`);
  }
}
for (const warning of report.warnings) {
  console.log(`! ${warning}`);
}
const expectedObserved =
  report.metrics.references.observedBlockedExpected +
  report.metrics.references.observedUnprobedExpected;
if (expectedObserved > 0) {
  console.log(
    `  ${expectedObserved} observed citation(s) are tracked known-blocked host exceptions (XDA 403)`,
  );
}
const covered = report.metrics.coverage;
console.log(
  `Accuracy audit: ${report.checks.length - failed.length}/${report.checks.length} check(s) passed; ` +
    `coverage build dates ${covered.buildDate.pct}%, patches ${covered.securityPatch.pct}%, ` +
    `Android versions ${covered.androidVersion.pct}%, ` +
    `relock ${covered.relockSupported.pct}% supported / ${covered.relockUnsupported.pct}% unsupported, ` +
    `evidence ${covered.evidence.pct}%`,
);
console.log(
  `  ${report.samples.length} deterministic sample(s) for review → ${ACCURACY_REPORT_PATH}`,
);
if (live) {
  const { summary } = live;
  console.log(
    `  live sample checks: ${summary.match}/${summary.total} match, ` +
      `${summary.mismatch} mismatch, ${summary.unverified} unverified, ` +
      `${summary.reviewed} manually reviewed, ${summary.error} error`,
  );
  for (const check of live.checks.filter(
    (entry) => entry.status === "mismatch" || entry.status === "error",
  )) {
    console.log(
      `  ${check.status === "mismatch" ? "✗" : "?"} ${check.field} ${check.key}: ${check.detail}`,
    );
  }
}

if (failed.length > 0 || (live && live.summary.mismatch > 0)) {
  process.exit(1);
}
