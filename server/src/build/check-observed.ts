import { parseAllSources } from "../validate.ts";
import { OBSERVED_HEALTH_PATH } from "../paths.ts";
import { hostOf, probe } from "./probe.ts";
import {
  pruneLedger,
  probeObserved,
  readObservedLedger,
  selectObservedUrls,
  writeObservedLedger,
  type ProbeObservedResult,
} from "./observed.ts";

// Observed reference gate. A URL the source published is evidence that the
// project names this device, but the page can disappear after the snapshot was
// taken. A persistent ledger schedules the oldest due URLs up to a per-run
// budget, spreads hosts across runs and puts a host that blocks or times out
// into cooldown instead of hammering every citation on it.
//
// `OBSERVED_SAMPLE` sets the per-run budget (default 100).
// Same rule as the derived gate: 404/410 is dead, everything else is not proof
// that a page is gone. Dead citations fail the run; blocked and unreachable
// ones stay published and are retried later.

const DEFAULT_SAMPLE = 100;

const configured = process.env.OBSERVED_SAMPLE;
const size = configured === undefined ? DEFAULT_SAMPLE : Number(configured);
if (!Number.isInteger(size) || size < 0) {
  console.error(`OBSERVED_SAMPLE must be a whole number, got ${configured}`);
  process.exit(2);
}
if (size === 0) {
  console.log("✓ observed reference check disabled (OBSERVED_SAMPLE=0)");
  process.exit(0);
}

const now = new Date();
const records = await parseAllSources();

// One entry per URL; the first record that names it carries the label. Record
// order is the registry's, so the label is stable across runs.
const observed = new Map<string, { romName: string; codename: string }>();
for (const record of records) {
  const url = record.referenceUrl;
  if (record.referenceKind !== "observed" || !url) continue;
  if (!observed.has(url)) {
    observed.set(url, { romName: record.romName, codename: record.codename });
  }
}

const urls = [...observed.keys()].sort();
if (urls.length === 0) {
  console.log("✓ no observed reference(s) to check");
  process.exit(0);
}

const ledger = await readObservedLedger(OBSERVED_HEALTH_PATH);
const selection = selectObservedUrls(urls, ledger, now, size);
const blockedHostCount = selection.blockedHosts.length;

console.log(
  `Probing ${selection.selected.length} of ${urls.length} observed reference(s)` +
    ` (${selection.due} due${
      blockedHostCount ? `, ${blockedHostCount} blocked host(s) deferred` : ""
    })…`,
);

const result: ProbeObservedResult = selection.selected.length
  ? await probeObserved(ledger, selection.selected, { now, probe })
  : { ledger, outcomes: [], skipped: [] };

const updated = pruneLedger(result.ledger, urls);
updated.generatedAt = now.toISOString();
await writeObservedLedger(OBSERVED_HEALTH_PATH, updated);

const ofState = (state: string) =>
  result.outcomes.filter((outcome) => outcome.state === state);
const dead = ofState("dead").sort((a, b) => a.url.localeCompare(b.url));
const ok = ofState("ok").length;
const blocked = ofState("blocked").length + result.skipped.length;
const unreachable = ofState("unreachable").length;

for (const entry of updated.hosts) {
  const citations = urls.filter((url) => hostOf(url) === entry.host).length;
  const status = entry.httpStatus === null ? "" : ` HTTP ${entry.httpStatus}`;
  console.log(
    `  ${entry.host}: ${entry.state}${status} across ${citations} observed citation(s); next check after ${entry.nextCheckAt}`,
  );
}

if (dead.length) {
  console.log(
    `✗ ${ok} ok, ${dead.length} dead, ${blocked} blocked, ${unreachable} unreachable` +
      ` across ${result.outcomes.length} probed observed reference(s) → ${OBSERVED_HEALTH_PATH}`,
  );
  for (const outcome of dead) {
    const label = observed.get(outcome.url)!;
    console.log(`  ${outcome.url} (${label.romName} / ${label.codename})`);
  }
  console.log(
    "\nA dead citation is a false claim: fix the source or drop the reference.",
  );
  process.exit(1);
}

console.log(
  `✓ ${ok} ok, 0 dead, ${blocked} blocked, ${unreachable} unreachable` +
    ` across ${result.outcomes.length} probed observed reference(s) → ${OBSERVED_HEALTH_PATH}`,
);
