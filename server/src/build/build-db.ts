import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import Database from "better-sqlite3";

import { auditBuild } from "./audit.ts";
import { buildDatabase } from "./database.ts";
import { generateDdl } from "../db/ddl.ts";
import { normalizedRomDeviceSchema } from "../normalized.ts";
import type { NormalizedRomDevice } from "../normalized.ts";
import {
  ALIASES_PATH,
  AUDIT_REPORT_PATH,
  DATA_DIR,
  DB_PATH,
  DIST_DIR,
  NDJSON_PATH,
  OBSERVED_HEALTH_PATH,
  REFERENCE_BLOCKLIST_PATH,
  REFERENCE_OVERRIDES_PATH,
  REGISTRY_REPORT_PATH,
  ROSTER_UPDATES_PATH,
  SCHEMA_SQL_PATH,
  VENDOR_SUPPORT_PATH,
} from "../paths.ts";
import { readBlockedHosts } from "../data/reference-blocklist.ts";
import { readDeadReferences } from "../data/reference-overrides.ts";
import { readObservedLedger } from "./observed.ts";
import type { RosterUpdatesSnapshot } from "../data/roster-repos.ts";
import type { VendorSupportSnapshot } from "../data/vendor-support.ts";
import { readSourceHealth } from "../ingest/health.ts";
import { sources } from "../sources/registry.ts";
import { selectCatalog } from "../sources/catalog.ts";
import {
  PLAY_DEVICES_FILE,
  parsePlayDevices,
} from "../sources/play-devices.ts";

const raw = await readFile(NDJSON_PATH, "utf8");
const records: NormalizedRomDevice[] = raw
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => normalizedRomDeviceSchema.parse(JSON.parse(line)));

await mkdir(DIST_DIR, { recursive: true });
// The DDL is derived from the schema and shipped alongside the exports.
await writeFile(SCHEMA_SQL_PATH, generateDdl(), "utf8");

// The Play snapshot supplies most of the catalogue. A missing file would
// silently shrink the dataset by thousands of devices, so fail loudly.
const catalogPath = join(DATA_DIR, PLAY_DEVICES_FILE);
if (!existsSync(catalogPath)) {
  throw new Error(
    `Missing ${catalogPath}. Fetch it with: npm run ingest -- play-devices`,
  );
}
const catalog = selectCatalog(
  parsePlayDevices(await readFile(catalogPath, "utf8")),
).entries;

// Every artifact built from this snapshot must report the same freshness, so
// take the time from the normalized file rather than this run.
const generatedAt = process.env.SOURCE_DATE_EPOCH
  ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString()
  : (await stat(NDJSON_PATH)).mtime.toISOString();

// The snapshot is optional so a checkout that has never fetched it still
// builds; the device pages simply have no vendor support date to show.
let vendorSupport: VendorSupportSnapshot | null = null;
try {
  vendorSupport = JSON.parse(
    await readFile(VENDOR_SUPPORT_PATH, "utf8"),
  ) as VendorSupportSnapshot;
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

// Optional for the same reason as vendor support: a fresh checkout can build,
// the ROM pages simply show no upstream roster commit date.
let rosterUpdates: RosterUpdatesSnapshot | null = null;
try {
  rosterUpdates = JSON.parse(
    await readFile(ROSTER_UPDATES_PATH, "utf8"),
  ) as RosterUpdatesSnapshot;
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const deadReferences = new Set(readDeadReferences(REFERENCE_OVERRIDES_PATH));
const observedLedger = await readObservedLedger(OBSERVED_HEALTH_PATH);
for (const entry of observedLedger.entries) {
  if (entry.state === "dead") deadReferences.add(entry.url);
}

const result = buildDatabase(
  records,
  DB_PATH,
  catalog.map((entry) => ({
    vendor: entry.vendor,
    codename: entry.codename,
    names: entry.names,
  })),
  deadReferences,
  generatedAt,
  readBlockedHosts(REFERENCE_BLOCKLIST_PATH),
  await readSourceHealth(),
  vendorSupport,
  rosterUpdates,
);

// Alias resolution is a generation-time normalization; the resolved mapping is
// emitted as a reviewable artifact rather than stored in the DB.
await writeFile(
  ALIASES_PATH,
  JSON.stringify(result.aliases, null, 2) + "\n",
  "utf8",
);

// Curation backlog: source names for uncurated devices, with conflicts flagged
// so the registry can be grown incrementally.
await writeFile(
  REGISTRY_REPORT_PATH,
  JSON.stringify(result.registryReport, null, 2) + "\n",
  "utf8",
);

const report = result.registryReport.summary;
console.log(
  `Built ${DB_PATH}\n  ${result.romCount} ROM(s), ${result.deviceCount} device(s), ` +
    `${result.catalogCount} catalogue seed(s), ` +
    `${result.edgeCount} edge(s), ${result.registryCount} registry entr(ies), ` +
    `${result.aliases.length} alias(es)\n` +
    `  Registry: ${report.curated} curated, ${report.sourceNamed} source-named, ` +
    `${report.unnamed} unnamed, ${report.conflicts} conflict(s), ` +
    `${report.suspicious} suspicious → ${REGISTRY_REPORT_PATH}`,
);

// Global invariants run once, here, not inside every test: the build fails
// before export when a record cannot be attributed, a non-device leaked in, or
// a key repeats. The report keeps the provenance for the failing refresh.
const sqlite = new Database(DB_PATH, { readonly: true });
const devices = sqlite
  .prepare("select vendor, codename from devices")
  .all() as Array<{ vendor: string; codename: string }>;
sqlite.close();

const audit = auditBuild({
  records,
  devices,
  unattributed: result.unattributed,
  sources,
  generatedAt,
});
await writeFile(
  AUDIT_REPORT_PATH,
  JSON.stringify(audit, null, 2) + "\n",
  "utf8",
);

if (audit.issues.length > 0) {
  console.error(
    `\nAudit failed: ${audit.issues.length} issue(s) → ${AUDIT_REPORT_PATH}`,
  );
  for (const issue of audit.issues) {
    const where = [issue.romId, issue.file].filter(Boolean).join(" / ");
    console.error(
      `  [${issue.code}] ${where ? `${where}: ` : ""}${issue.message}`,
    );
  }
  process.exitCode = 1;
} else {
  console.log(
    `  Audit: ${audit.checked.records} record(s) → ${audit.checked.devices} device(s), no issues`,
  );
}
