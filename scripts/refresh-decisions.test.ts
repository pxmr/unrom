import assert from "node:assert/strict";
import { test } from "node:test";

import {
  aggregateStatus,
  buildRefreshReport,
  isSnapshotPath,
  publishReason,
  snapshotOnly,
} from "./refresh-decisions.ts";
import type { RefreshReportInput } from "./refresh-decisions.ts";

test("snapshot paths are the published data and its reports", () => {
  assert.equal(isSnapshotPath("data/alphadroid.json"), true);
  assert.equal(isSnapshotPath("data/lineageos.json"), true);
  assert.equal(isSnapshotPath("server/observed-health.json"), true);
  assert.equal(isSnapshotPath("server/reference-overrides.json"), true);
  assert.equal(isSnapshotPath("server/roster-updates.json"), true);
  assert.equal(isSnapshotPath("server/source-health.json"), true);
  assert.equal(isSnapshotPath("server/vendor-support.json"), true);
  assert.equal(isSnapshotPath("docs/coverage.md"), true);

  assert.equal(isSnapshotPath("data2/alphadroid.json"), false);
  assert.equal(isSnapshotPath("data"), false);
  assert.equal(isSnapshotPath("docs/coverage.md.bak"), false);
  assert.equal(isSnapshotPath("server/src/build/audit.ts"), false);
  assert.equal(isSnapshotPath("server/reference-overrides.json.bak"), false);
});

test("a snapshot-only diff needs at least one snapshot file", () => {
  assert.equal(snapshotOnly([]), false);
  assert.equal(
    snapshotOnly(["data/a.json", "server/source-health.json"]),
    true,
  );
  assert.equal(
    snapshotOnly(["data/a.json", "server/src/build/audit.ts"]),
    false,
  );
  assert.equal(snapshotOnly(["README.md"]), false);
});

test("the last failing check decides the refresh status", () => {
  assert.equal(aggregateStatus([]), 0);
  assert.equal(
    aggregateStatus([
      { name: "sources", code: 0 },
      { name: "observed", code: 0 },
      { name: "vendor", code: 0 },
      { name: "guides", code: 0 },
    ]),
    0,
  );
  assert.equal(aggregateStatus([{ name: "sources", code: 1 }]), 1);
  assert.equal(
    aggregateStatus([
      { name: "sources", code: 1 },
      { name: "observed", code: 0 },
      { name: "vendor", code: 0 },
      { name: "guides", code: 0 },
    ]),
    1,
  );
  assert.equal(
    aggregateStatus([
      { name: "sources", code: 1 },
      { name: "observed", code: 2 },
      { name: "vendor", code: 0 },
      { name: "guides", code: 3 },
    ]),
    3,
  );
});

test("the publish reason follows the changed files and the mode", () => {
  assert.equal(publishReason([], true), "unchanged");
  assert.equal(publishReason(["data/a.json"], true), "committed");
  assert.equal(publishReason(["data/a.json"], false), "no-commit");
});

function reportInput(
  overrides: Partial<RefreshReportInput> = {},
): RefreshReportInput {
  return {
    startedAt: "2026-12-05T10:00:00.000Z",
    generatedAt: "2026-12-05T10:05:00.000Z",
    ingest: { refreshed: 71, failed: 0, code: 0 },
    checks: [
      { name: "sources", code: 0 },
      { name: "observed", code: 0 },
      { name: "vendor", code: 0 },
      { name: "guides", code: 0 },
    ],
    changedFiles: ["data/a.json"],
    commitAllowed: true,
    committed: false,
    pushed: false,
    head: "abc1234",
    ...overrides,
  };
}

test("a committed refresh reports its commit and status", () => {
  const report = buildRefreshReport(
    reportInput({ committed: true, pushed: true }),
  );

  assert.equal(report.reason, "committed");
  assert.equal(report.pushed, true);
  assert.equal(report.status, 0);
  assert.equal(report.head, "abc1234");
  assert.deepEqual(report.changedFiles, ["data/a.json"]);
  assert.equal("commitAllowed" in report, false);
});

test("a local refresh reports no-commit without a commit", () => {
  const report = buildRefreshReport(
    reportInput({ commitAllowed: false, committed: false }),
  );

  assert.equal(report.reason, "no-commit");
  assert.equal(report.status, 0);
});

test("an unchanged checkout reports nothing to publish", () => {
  const report = buildRefreshReport(reportInput({ changedFiles: [] }));

  assert.equal(report.reason, "unchanged");
});

test("a degraded refresh keeps its exit status in the report", () => {
  const report = buildRefreshReport(
    reportInput({
      committed: true,
      checks: [
        { name: "sources", code: 0 },
        { name: "observed", code: 0 },
        { name: "vendor", code: 1 },
        { name: "guides", code: 0 },
      ],
    }),
  );

  assert.equal(report.reason, "committed");
  assert.equal(report.status, 1);
});
