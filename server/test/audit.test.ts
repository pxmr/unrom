import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import Database from "better-sqlite3";

import { auditBuild } from "../src/build/audit.ts";
import { buildDatabase } from "../src/build/database.ts";
import type { NormalizedRomDevice } from "../src/normalized.ts";

const GENERATED_AT = "2026-12-05T00:00:00.000Z";
const SOURCES = [{ id: "testrom", file: "testrom.json" }];

function record(
  overrides: Partial<NormalizedRomDevice> = {},
): NormalizedRomDevice {
  return {
    romId: "testrom",
    romName: "Test ROM",
    codename: "testdevice",
    name: null,
    names: [],
    brand: null,
    referenceUrl: null,
    referenceKind: "observed",
    reportedCodename: null,
    hasBuild: true,
    buildDate: null,
    securityPatch: null,
    androidVersion: null,
    buildKind: "unknown",
    bootloaderUnlock: null,
    relock: null,
    lifecycle: null,
    ...overrides,
  };
}

function withDb(run: (dbPath: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "unrom-audit-"));
  try {
    run(join(dir, "unrom.sqlite"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("an unmapped brand fails the audit with its roster", () => {
  const rep = auditBuild({
    records: [record({ codename: "acme1", brand: "Acme", name: "Acme One" })],
    devices: [{ vendor: "unknown", codename: "acme1" }],
    unattributed: [
      {
        romId: "testrom",
        codename: "acme1",
        brand: "Acme",
        name: "Acme One",
      },
    ],
    sources: SOURCES,
    generatedAt: GENERATED_AT,
  });

  assert.equal(rep.issues.length, 1);
  const [issue] = rep.issues;
  assert.equal(issue?.code, "unattributed-record");
  assert.equal(issue?.romId, "testrom");
  assert.equal(issue?.file, "testrom.json");
  assert.equal(issue?.codename, "acme1");
  assert.match(issue?.message ?? "", /"Acme"/);
  assert.match(issue?.message ?? "", /VENDOR_BY_BRAND/);
});

test("an unknown device without a record is still reported", () => {
  const rep = auditBuild({
    records: [],
    devices: [{ vendor: "unknown", codename: "orphan" }],
    unattributed: [],
    sources: SOURCES,
    generatedAt: GENERATED_AT,
  });

  assert.deepEqual(
    rep.issues.map((issue) => issue.code),
    ["unknown-device"],
  );
});

test("a clean dataset has no issues", () => {
  const rep = auditBuild({
    records: [record({ codename: "cheetah", brand: "Google" })],
    devices: [{ vendor: "google", codename: "cheetah" }],
    unattributed: [],
    sources: SOURCES,
    generatedAt: GENERATED_AT,
  });

  assert.deepEqual(rep.issues, []);
  assert.deepEqual(rep.checked, { records: 1, devices: 1 });
});

test("a leaked emulator image is reported", () => {
  const rep = auditBuild({
    records: [],
    devices: [{ vendor: "google", codename: "gsi" }],
    unattributed: [],
    sources: SOURCES,
    generatedAt: GENERATED_AT,
  });

  assert.deepEqual(
    rep.issues.map((issue) => issue.code),
    ["excluded-codename"],
  );
});

test("a repeated device key is reported", () => {
  const rep = auditBuild({
    records: [],
    devices: [
      { vendor: "google", codename: "cheetah" },
      { vendor: "google", codename: "cheetah" },
    ],
    unattributed: [],
    sources: SOURCES,
    generatedAt: GENERATED_AT,
  });

  assert.deepEqual(
    rep.issues.map((issue) => issue.code),
    ["duplicate-device"],
  );
});

test("the build records an unattributed source with its rom", () => {
  withDb((dbPath) => {
    const result = buildDatabase(
      [record({ codename: "acme1", brand: "Acme", name: "Acme One" })],
      dbPath,
    );

    assert.deepEqual(result.unattributed, [
      {
        romId: "testrom",
        codename: "acme1",
        brand: "Acme",
        name: "Acme One",
      },
    ]);
  });
});

test("a vendor inherited from another record is not unattributed", () => {
  withDb((dbPath) => {
    const result = buildDatabase(
      [
        record({ codename: "shared", brand: "Google", name: "Pixel" }),
        record({ codename: "shared" }),
      ],
      dbPath,
    );

    assert.deepEqual(result.unattributed, []);

    const db = new Database(dbPath, { readonly: true });
    const vendors = db
      .prepare("select vendor from devices where codename = 'shared'")
      .all() as Array<{ vendor: string }>;
    db.close();
    assert.deepEqual(vendors, [{ vendor: "google" }]);
  });
});
