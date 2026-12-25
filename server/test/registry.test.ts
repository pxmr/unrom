import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";
import { buildDatabase } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import { DEVICE_NAMES } from "../src/data/registry.ts";
import { buildRecord } from "../src/sources/adapter.ts";
import { parseAllSources } from "../src/validate.ts";

test("registry-only devices ship with zero ROMs", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase([], dbPath);
    assert.equal(built.deviceCount, Object.keys(DEVICE_NAMES).length);

    const api = createApi(dbPath);
    const devices = api.listDevices();
    assert.equal(devices.length, Object.keys(DEVICE_NAMES).length);

    // A curated device no roster reports is still part of the catalogue.
    const madrid = api.getDevice("huawei", "madrid");
    assert.equal(madrid?.name, "Huawei Y6 (2019)");
    assert.equal(madrid?.roms.length, 0);
    assert.equal(madrid?.confidence, "unverified");
    assert.deepEqual(madrid?.sources, []);

    const listed = devices.find((device) => device.codename === "madrid");
    assert.deepEqual(listed?.roms, []);
    assert.equal(listed?.confidence, "unverified");
    assert.equal(listed?.name, "Huawei Y6 (2019)");

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("device pages filter by letter and offset", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    const firstX = api.listDevicesPage({ letter: "X", limit: 5 });
    assert.equal(firstX.length, 5);
    assert.ok(
      firstX.every((device) =>
        (device.name ?? device.codename).toUpperCase().startsWith("X"),
      ),
    );

    const xTotal = api.countDevices({ letter: "X" });
    assert.ok(xTotal > 5);
    assert.equal(api.listDevicesPage({ letter: "X" }).length, xTotal);

    const secondX = api.listDevicesPage({
      letter: "X",
      limit: 5,
      offset: 5,
    });
    assert.notDeepEqual(
      firstX.map((device) => device.codename),
      secondX.map((device) => device.codename),
    );

    const numeric = api.listDevicesPage({ letter: "#", limit: 5 });
    assert.ok(numeric.length > 0);
    assert.ok(
      numeric.every(
        (device) => !/^[A-Za-z]/.test(device.name ?? device.codename),
      ),
    );

    assert.equal(
      api.listDevicesPage({ vendor: "xiaomi" }).length,
      api.countDevices({ vendor: "xiaomi" }),
    );

    // Directory pages put ROM-covered devices first, so the first page is
    // useful even when the catalogue tail has no builds.
    const huawei = api.listDevicesPage({ vendor: "huawei" });
    assert.ok(huawei.some((device) => device.roms.length > 0));
    assert.ok(huawei.some((device) => device.roms.length === 0));
    let sawEmptyDevice = false;
    for (const device of huawei) {
      if (device.roms.length === 0) sawEmptyDevice = true;
      else
        assert.equal(sawEmptyDevice, false, "covered device after empty one");
    }

    // No limit keeps the previous full-list behaviour; the page size is capped.
    assert.equal(api.listDevices().length, built.deviceCount);
    assert.equal(api.listDevicesPage({ limit: 1000 }).length, 200);
    assert.equal(
      api.listDevicesPage({ offset: built.deviceCount - 2 }).length,
      2,
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the registry report flags curated entries that miss source names", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(
      [
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "otter",
          name: "SHIFTphone 8.0",
          names: [
            "SHIFTphone 8.0",
            "SHIFTphone 8.1",
            "SHIFTphone 8.0 (Android TV)",
            "SHIFTphone 9",
          ],
          brand: "SHIFT",
        }),
      ],
      dbPath,
    );

    const gap = built.registryReport.nameGaps.find(
      (entry) => entry.codename === "otter",
    );
    assert.deepEqual(gap?.curated, ["SHIFTphone 8.0", "SHIFTphone 8.1"]);
    assert.deepEqual(gap?.observed, ["SHIFTphone 9"]);
    assert.equal(
      built.registryReport.summary.nameGaps,
      built.registryReport.nameGaps.length,
    );

    // Curated names still win, and both models are listed.
    const db = new Database(dbPath, { readonly: true });
    const device = db
      .prepare("select name, names from devices where codename = 'otter'")
      .get() as { name: string; names: string };
    assert.equal(device.name, "SHIFTphone 8.0");
    assert.deepEqual(JSON.parse(device.names), [
      "SHIFTphone 8.0",
      "SHIFTphone 8.1",
    ]);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("devices outside the registry stay unnamed", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(
      [
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "uncurateddevice",
          name: "Source Model Name",
          names: ["Source Model Name"],
        }),
      ],
      dbPath,
    );

    const db = new Database(dbPath, { readonly: true });
    const device = db
      .prepare("select name, names from devices where codename = ?")
      .get("uncurateddevice") as { name: string | null; names: string | null };
    assert.equal(device.name, null);
    assert.equal(device.names, null);

    // The report still surfaces the source name as a curation candidate.
    assert.equal(built.registryReport.summary.sourceNamed, 1);
    assert.equal(built.registryReport.summary.unnamed, 0);
    assert.equal(built.registryReport.candidates[0]?.name, "Source Model Name");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the registry exposes every curated entry", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    const entries = api.listRegistry();
    assert.equal(entries.length, Object.keys(DEVICE_NAMES).length);

    // The curation report covers every device that is not curated.
    const report = built.registryReport;
    assert.equal(report.summary.registryEntries, entries.length);
    assert.equal(
      report.summary.curated +
        report.summary.sourceNamed +
        report.summary.unnamed,
      report.summary.devices,
    );
    assert.equal(report.summary.devices, built.deviceCount);
    assert.equal(
      report.candidates.length,
      report.summary.devices - report.summary.curated,
    );
    assert.equal(
      report.summary.suspicious,
      report.candidates.filter((candidate) => candidate.suspicious).length,
    );
    for (const candidate of report.candidates) {
      assert.equal(
        candidate.suspicious,
        candidate.issues.length > 0,
        `${candidate.vendor}/${candidate.codename}`,
      );
    }
    assert.equal(
      report.candidates.some((candidate) => candidate.codename === "sweet"),
      false,
      "curated devices are not candidates",
    );
    for (const conflict of report.conflicts) {
      assert.ok(conflict.sources.length > 1);
      assert.ok(
        new Set(conflict.sources.map((source) => source.name)).size > 1,
      );
    }

    const sweet = entries.find(
      (entry) => entry.vendor === "xiaomi" && entry.codename === "sweet",
    );
    assert.deepEqual(sweet?.names, [
      "Redmi Note 10 Pro",
      "Redmi Note 10 Pro Max",
    ]);
    assert.equal(sweet?.name, "Redmi Note 10 Pro");
    assert.equal(sweet?.supported, true);
    assert.ok(sweet?.sources.length);
    assert.ok(
      ["verified", "inferred", "manual", "unverified"].includes(
        sweet?.confidence ?? "",
      ),
    );

    // Registry-only entries are unverified and have no sources.
    const eos = entries.find(
      (entry) => entry.vendor === "xiaomi" && entry.codename === "eos",
    );
    assert.equal(eos?.supported, false);
    assert.equal(eos?.confidence, "unverified");
    assert.deepEqual(eos?.sources, []);

    // Lookup works in both directions through the search filter.
    assert.deepEqual(
      api.listRegistry("sweetin").map((entry) => entry.codename),
      ["sweetin"],
    );
    assert.deepEqual(
      api.listRegistry(undefined, "xiaomi").map((entry) => entry.vendor),
      Array(entries.filter((entry) => entry.vendor === "xiaomi").length).fill(
        "xiaomi",
      ),
    );
    assert.equal(
      api.listRegistry(undefined, "Xiaomi").length,
      api.listRegistry(undefined, "xiaomi").length,
      "vendor filter is case-insensitive",
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("catalogue emulator images are not devices", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase([], dbPath, [
      { vendor: "google", codename: "tokay", names: ["Pixel 9"] },
      { vendor: "google", codename: "generic_x86_64", names: ["Emulator"] },
      { vendor: "google", codename: "generic_x86_arm", names: ["Emualtor"] },
      { vendor: "google", codename: "emu64xa", names: ["emulator"] },
      {
        vendor: "google",
        codename: "generic_64bitonly_x86_64",
        names: ["gcar emulator"],
      },
    ]);

    const db = new Database(dbPath, { readonly: true });
    const found = (codename: string) =>
      db.prepare("select 1 from devices where codename = ?").get(codename);

    for (const codename of [
      "generic_x86_64",
      "generic_x86_arm",
      "emu64xa",
      "generic_64bitonly_x86_64",
    ]) {
      assert.equal(found(codename), undefined, `${codename} became a device`);
    }
    assert.ok(found("tokay"), "a real catalogue device was dropped");
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("brand and letter summaries cover the whole catalogue", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase([], dbPath, [
      { vendor: "google", codename: "catalog_only", names: ["Catalog Only"] },
      { vendor: "realme", codename: "cjk_test", names: ["真我 GT"] },
      { vendor: "realme", codename: "digit_test", names: ["10.or G"] },
    ]);
    const api = createApi(dbPath);

    const brands = api.listBrands();
    const google = brands.find((brand) => brand.vendor === "google");
    assert.ok(google);
    assert.ok(google.deviceCount >= 1);
    assert.ok(google.withRoms <= google.deviceCount);
    assert.equal(
      brands.reduce((sum, brand) => sum + brand.deviceCount, 0),
      built.deviceCount,
    );
    assert.ok(brands.every((brand) => brand.withRoms <= brand.deviceCount));

    const letters = api.letterCounts();
    assert.equal(
      letters.reduce((sum, letter) => sum + letter.deviceCount, 0),
      built.deviceCount,
    );
    assert.equal(letters.at(-1)?.letter, "other");
    assert.equal(
      letters.reduce((sum, letter) => sum + letter.withRoms, 0),
      0,
    );

    const cjk = api.listDevicesPage({ letter: "other" });
    assert.ok(cjk.some((device) => device.codename === "cjk_test"));
    assert.ok(!cjk.some((device) => device.codename === "digit_test"));
    const numeric = api.listDevicesPage({ letter: "#" });
    assert.ok(numeric.some((device) => device.codename === "digit_test"));
    assert.ok(!numeric.some((device) => device.codename === "cjk_test"));

    const summary = api.getSummary();
    assert.equal(summary.deviceCount, built.deviceCount);
    assert.equal(summary.brandCount, brands.length);
    assert.equal(summary.romCount, api.listRoms().length);
    assert.equal(
      summary.coveredRomCount,
      api.listRoms().filter((rom) => rom.deviceCount > 0).length,
    );
    assert.deepEqual(summary.topDevices, []);

    assert.equal(api.getDevice("google", "catalog_only")?.name, "Catalog Only");

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
