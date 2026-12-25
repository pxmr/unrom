import assert from "node:assert/strict";
import { test } from "node:test";

import type { AccuracyDataset, AccuracyInput } from "../src/build/accuracy.ts";
import { auditAccuracy } from "../src/build/accuracy.ts";
import { buildRecord } from "../src/sources/adapter.ts";

function baseInput(): AccuracyInput {
  const record = buildRecord({
    romId: "test-rom",
    romName: "Test ROM",
    codename: "cheetah",
    name: "Pixel 7 Pro",
    brand: "Google",
    referenceUrl: "https://example.test/devices/cheetah",
    referenceKind: "observed",
    buildDate: "2026-01-02",
    securityPatch: "2026-01-01",
  });
  const dataset: AccuracyDataset = {
    meta: {
      generatedAt: "2026-01-03T00:00:00.000Z",
      contentHash: "test",
    },
    devices: [
      {
        vendor: "google",
        vendorName: "Google",
        codename: "cheetah",
        name: "Pixel 7 Pro",
        names: ["Pixel 7 Pro"],
        aliases: [],
        group: ["cheetah"],
        roms: [],
        match: [],
        confidence: null,
      },
    ],
    vendorSupport: [],
    bootloaderPolicies: [],
    registry: [],
    roms: [
      {
        id: "test-rom",
        name: "Test ROM",
        status: "active",
        deviceCount: 1,
        tagline: null,
        sourceUrl: null,
        rosterUpdatedAt: null,
        rosterUrl: null,
        devices: [
          {
            vendor: "google",
            codename: "cheetah",
            name: "Pixel 7 Pro",
            romCount: 1,
          },
        ],
        build: {
          newest: "2026-01-02",
          devicesWithBuild: 1,
          sourceUrl: null,
        },
        sourceHealth: [],
      },
    ],
    mappings: [
      {
        vendor: "google",
        vendorName: "Google",
        codename: "cheetah",
        deviceName: "Pixel 7 Pro",
        romId: "test-rom",
        romName: "Test ROM",
        referenceUrl: "https://example.test/devices/cheetah",
        referenceKind: "observed",
        reportedCodename: null,
        build: {
          date: "2026-01-02",
          securityPatch: "2026-01-01",
          androidVersion: null,
        },
        buildKind: "unknown",
        lifecycle: null,
        relock: null,
        verifiedBoot: null,
      },
    ],
    variants: [],
  };

  return {
    dataset,
    normalized: [record],
    snapshotRecords: [record],
    auditReport: { checked: { records: 1, devices: 1 }, issues: [] },
    sourceHealth: [],
    observed: { entries: [] },
    deadReferences: new Set(),
    registryReport: {
      summary: { nameGaps: 0, conflicts: 0, suspicious: 0 },
      nameGaps: [],
    },
    sampleSize: 2,
  };
}

test("accuracy audit passes on a consistent provenance chain", () => {
  const report = auditAccuracy(baseInput());
  const failed = report.checks.filter((check) => !check.passed);
  assert.deepEqual(failed, []);
  assert.equal(report.metrics.coverage.buildDate.count, 1);
  assert.equal(report.metrics.coverage.securityPatch.count, 1);
  assert.ok(report.samples.some((sample) => sample.field === "mapping.build"));
  assert.ok(report.samples.some((sample) => sample.field === "device.catalog"));
});

test("accuracy audit rejects a claim that is not backed by the source record", () => {
  const input = baseInput();
  input.dataset.mappings[0]!.build!.date = "2026-02-01";
  const report = auditAccuracy(input);
  const provenance = report.checks.find(
    (check) => check.name === "mapping-provenance",
  );
  const dates = report.checks.find(
    (check) => check.name === "date-consistency",
  );

  assert.equal(provenance?.passed, false);
  assert.equal(dates?.passed, false);
  assert.ok(
    provenance?.issues.some((issue) => issue.includes("build date 2026-02-01")),
  );
  assert.ok(
    dates?.issues.some((issue) => issue.includes("after dataset date")),
  );
});

test("accuracy audit rejects an Android version not backed by the source record", () => {
  const input = baseInput();
  input.dataset.mappings[0]!.build!.androidVersion = "17";
  const report = auditAccuracy(input);
  const provenance = report.checks.find(
    (check) => check.name === "mapping-provenance",
  );

  assert.equal(provenance?.passed, false);
  assert.ok(
    provenance?.issues.some((issue) =>
      issue.includes("Android version 17 is not backed"),
    ),
  );
});

test("accuracy audit accepts a curated fallback for a dead citation", () => {
  const input = baseInput();
  input.normalized[0]!.referenceUrl =
    "https://sourceforge.net/projects/derpfest/files/olivewood/";
  input.snapshotRecords = input.normalized;
  input.dataset.mappings[0]!.referenceUrl =
    "https://derpfest.org/devices-index.json";

  const report = auditAccuracy(input);
  assert.equal(
    report.checks.find((check) => check.name === "mapping-provenance")?.passed,
    true,
  );
  assert.equal(
    report.checks.find((check) => check.name === "reference-integrity")?.passed,
    true,
  );
});

test("accuracy audit rejects a relock date that differs from its source read", () => {
  const input = baseInput();
  input.normalized[0]!.relock = {
    status: "supported",
    summary: "lists the bootloader as lockable",
    sourceUrl: "https://example.test/devices/cheetah",
    verifiedAt: "2026-01-01",
  };
  input.snapshotRecords = input.normalized;
  input.dataset.mappings[0]!.relock = {
    status: "supported",
    summary: "lists the bootloader as lockable",
    sourceUrl: "https://example.test/devices/cheetah",
    verifiedAt: "2026-01-03",
    scope: "device",
  };
  input.sourceHealth = [
    {
      id: "test-rom",
      file: "test.json",
      lastSuccessAt: "2026-01-03T08:00:00.000Z",
      lastError: null,
    },
  ];

  const passing = auditAccuracy(input);
  assert.equal(
    passing.checks.find((check) => check.name === "relock-source-date")?.passed,
    true,
  );

  input.dataset.mappings[0]!.relock!.verifiedAt = "2026-01-01";
  input.normalized[0]!.relock!.verifiedAt = "2026-01-01";
  input.snapshotRecords = input.normalized;
  const failing = auditAccuracy(input);
  assert.equal(
    failing.checks.find((check) => check.name === "relock-source-date")?.passed,
    false,
  );
});
