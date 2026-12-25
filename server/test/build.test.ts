import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";
import { buildDatabase } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import {
  canonicalCodename,
  expandCodename,
  isValidCodename,
  vendorForBrand,
} from "../src/data/identity.ts";
import {
  androidVersionFromName,
  androidVersionFromSdk,
  buildRecord,
  createParser,
  normalizeDate,
  selectors,
} from "../src/sources/adapter.ts";
import { parseKaliNetHunter } from "../src/sources/kali-nethunter.ts";
import { parseAllSources } from "../src/validate.ts";

test("build produces a consistent dataset", async () => {
  const records = await parseAllSources();
  assert.ok(records.length > 0, "no records parsed");

  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const result = buildDatabase(records, dbPath);
    assert.ok(result.romCount > 0, "no roms");
    assert.ok(result.deviceCount > 0, "no devices");
    assert.ok(result.edgeCount > 0, "no edges");

    const db = new Database(dbPath, { readonly: true });
    const count = (sql: string) => (db.prepare(sql).get() as { c: number }).c;

    assert.equal(
      count(
        "select count(*) c from (select rom_id, vendor, codename from rom_devices group by 1,2,3 having count(*) > 1)",
      ),
      0,
      "duplicate edges",
    );
    assert.equal(
      count("select count(*) c from devices where codename like '%/%'"),
      0,
      "combined codenames became devices",
    );

    // The registry owns casing. A source spelling (`fp3`) and the curated one
    // (`FP3`) must resolve to one device, or the empty row shadows the coverage.
    assert.deepEqual(
      db
        .prepare(
          "select vendor, lower(codename) as codename, count(*) as n from devices group by vendor, lower(codename) having n > 1",
        )
        .all(),
      [],
      "case-only duplicate devices",
    );
    const fp3 = db
      .prepare(
        "select codename, name, covered from devices where vendor = 'fairphone' and lower(codename) = 'fp3'",
      )
      .all() as Array<{ codename: string; name: string; covered: number }>;
    assert.equal(fp3.length, 1, "one Fairphone 3 device");
    assert.equal(fp3[0].codename, "FP3");
    assert.equal(fp3[0].name, "Fairphone 3");
    assert.equal(fp3[0].covered, 1, "Fairphone 3 keeps its ROM builds");

    // A variant's stored count includes the covering build's ROMs, so search
    // can rank on it.
    const variantCounts = db
      .prepare(
        "select codename, rom_count from devices where vendor = 'xiaomi' and codename in ('sweet', 'sweetin')",
      )
      .all() as Array<{ codename: string; rom_count: number }>;
    assert.equal(variantCounts.length, 2);
    assert.ok(variantCounts.every((row) => row.rom_count > 0));
    assert.equal(variantCounts[0].rom_count, variantCounts[1].rom_count);

    // Alias resolution is emitted as an artifact; every alias must resolve to a
    // device that actually exists.
    for (const alias of result.aliases) {
      const found = db
        .prepare("select 1 from devices where vendor = ? and codename = ?")
        .get(alias.vendor, alias.codename);
      assert.ok(found, `alias ${alias.alias} points at a missing device`);
    }
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the build timestamp comes from the snapshot", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const iso = "2020-01-02T03:04:05.000Z";
    const built = buildDatabase([], dbPath, [], new Set(), iso);
    assert.equal(built.generatedAt, iso);

    const api = createApi(dbPath);
    assert.equal(api.getMeta().generatedAt, iso);
    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("device bootloader statements are stamped with the source read date", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const record = buildRecord({
      romId: "lineageos",
      romName: "LineageOS",
      codename: "B2N",
      name: "7 plus",
      brand: "Nokia",
      bootloaderUnlock: {
        status: "unsupported",
        summary: "LineageOS wiki marks this device as not unlockable.",
        sourceName: "LineageOS wiki",
        sourceUrl: "https://wiki.lineageos.org/devices/B2N/",
      },
    });
    buildDatabase(
      [record],
      dbPath,
      [],
      new Set(),
      "2026-12-25T00:00:00.000Z",
      [],
      [
        {
          id: "lineageos",
          file: "lineageos.json",
          lastSuccessAt: "2026-12-25T19:00:00.000Z",
          lastError: null,
        },
      ],
    );
    const api = createApi(dbPath);
    assert.deepEqual(api.getDevice("nokia", "B2N")?.bootloaderUnlock, {
      status: "unsupported",
      summary: "LineageOS wiki marks this device as not unlockable.",
      sourceName: "LineageOS wiki",
      sourceUrl: "https://wiki.lineageos.org/devices/B2N/",
      guideUrl: null,
      checkedAt: "2026-12-25",
    });
    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("roster commit dates are published separately from fetch health", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(
      [],
      dbPath,
      [],
      new Set(),
      "2026-12-25T00:00:00.000Z",
      [],
      [],
      null,
      {
        generatedAt: "2026-12-25T00:00:00.000Z",
        entries: {
          pixysos: {
            repo: "PixysOS/official_devices",
            url: "https://github.com/PixysOS/official_devices/commits",
            updatedAt: "2024-09-27",
            checkedAt: "2026-12-25T00:00:00.000Z",
          },
        },
      },
    );
    const api = createApi(dbPath);
    const rom = api.getRom("pixysos");
    assert.equal(rom?.rosterUpdatedAt, "2024-09-27");
    assert.equal(
      rom?.rosterUrl,
      "https://github.com/PixysOS/official_devices/commits",
    );
    assert.equal(built.aliases.length, 0);
    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("device relock statements are stamped with the source read date", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const record = buildRecord({
      romId: "test-rom",
      romName: "Test ROM",
      codename: "cheetah",
      brand: "Google",
      relock: {
        status: "supported",
        summary: "lists the bootloader as lockable",
        sourceUrl: "https://example.test/devices/cheetah",
        verifiedAt: "2026-11-15",
      },
    });
    buildDatabase(
      [record],
      dbPath,
      [],
      new Set(),
      "2026-12-25T18:00:00.000Z",
      [],
      [
        {
          id: "test-rom",
          file: "test.json",
          lastSuccessAt: "2026-12-25T18:23:12.363Z",
          lastError: null,
        },
      ],
    );

    const api = createApi(dbPath);
    assert.equal(api.listMappings()[0]?.relock?.verifiedAt, "2026-12-25");
    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("aliases are part of the content hash", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));

  try {
    const plainPath = join(dir, "plain.sqlite");
    const aliasPath = join(dir, "alias.sqlite");
    const base = {
      romId: "test-rom",
      romName: "Test ROM",
      brand: "Huawei",
    };
    const plain = buildRecord({ ...base, codename: "madrid" });
    const withAlias = buildRecord({ ...base, codename: "HWMRD-M1" });

    const plainBuild = buildDatabase([plain], plainPath);
    const aliasBuild = buildDatabase([withAlias], aliasPath);
    assert.deepEqual(plainBuild.aliases, []);
    assert.deepEqual(
      aliasBuild.aliases.map((alias) => alias.alias),
      ["HWMRD-M1"],
    );

    const hashOf = (path: string) => {
      const api = createApi(path);
      const hash = api.getMeta().contentHash;
      api.close();
      return hash;
    };
    assert.notEqual(hashOf(plainPath), hashOf(aliasPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Android API levels translate to public versions only when known", () => {
  assert.equal(androidVersionFromSdk(36), "16");
  assert.equal(androidVersionFromSdk("37"), "17");
  assert.equal(androidVersionFromSdk(99), null);
  assert.equal(androidVersionFromSdk(null), null);
});

test("Android version names normalize to a major release", () => {
  assert.equal(androidVersionFromName("17"), "17");
  assert.equal(androidVersionFromName("v16.2"), "16");
  assert.equal(androidVersionFromName("Android 11"), "11");
  assert.equal(androidVersionFromName("Thirteen"), "13");
  assert.equal(androidVersionFromName("thirteen_plus"), "13");
  assert.equal(androidVersionFromName("Twelve with GApps"), "12");
  assert.equal(androidVersionFromName("trece"), "13");
  assert.equal(androidVersionFromName("15.1"), "15");
  // A ROM version is not an Android version.
  assert.equal(androidVersionFromName("6.3"), null);
  assert.equal(androidVersionFromName("vT5.1"), null);
});

test("a source's version list publishes its newest Android release", () => {
  const parse = createParser({
    id: "example",
    romName: "Example",
    file: "example.json",
    select: selectors.array,
    androidVersion: ["supported_versions[].version_code"],
  });
  const records = parse(
    JSON.stringify([
      {
        codename: "device",
        supported_versions: [
          { version_code: "thirteen" },
          { version_code: "fourteen" },
          { version_code: "twelve" },
        ],
      },
    ]),
  );
  assert.equal(records[0]?.androidVersion, "14");
});

test("a release filename pattern can supply the Android version", () => {
  const parse = createParser({
    id: "example",
    romName: "Example",
    file: "example.json",
    select: selectors.array,
    androidVersionFromFilename: {
      path: ["filename"],
      pattern: /^Example-v\d+(?:\.\d+)*-[^-]+-(\d{1,2})\.\d+-/,
    },
  });
  const records = parse(
    JSON.stringify([
      {
        codename: "device",
        filename: "Example-v2.8-device-15.0-OFFICIAL-20250610-1437.zip",
      },
      { codename: "other", filename: "Example-unrelated.zip" },
    ]),
  );
  assert.equal(records[0]?.androidVersion, "15");
  assert.equal(records[1]?.androidVersion, null);
});

test("combined codenames expand to real devices", () => {
  assert.deepEqual(expandCodename("vayu/bhima"), ["vayu", "bhima"]);
  assert.deepEqual(expandCodename("haydnin/haydn"), ["haydnin", "haydn"]);
  assert.deepEqual(expandCodename("raphael/in"), ["raphael"]);
  assert.deepEqual(expandCodename("sapphire/sapphiren"), [
    "sapphire",
    "sapphiren",
  ]);
  assert.deepEqual(expandCodename("ginkgo/willow"), ["ginkgo", "willow"]);
  assert.deepEqual(expandCodename("mojito/sunny"), ["mojito", "sunny"]);
  assert.deepEqual(expandCodename("single"), ["single"]);
  assert.deepEqual(expandCodename("a/b/c"), ["a", "b", "c"]);
});

test("Kali variant keys resolve to real codenames", () => {
  const records = parseKaliNetHunter(`
- surya-16:
    model: Xiaomi Poco X3 NFC (PixelOS)
- oneplus-nord:
    model: OnePlus Nord
- oneplus6:
    model: OnePlus 6 / 6T
- stone-crdroid12:
    model: POCO X5 5G
`);
  assert.deepEqual(records.map((record) => record.codename).sort(), [
    "avicii",
    "enchilada",
    "fajita",
    "stone",
    "surya",
  ]);
});

test("Teracube 2e batch codenames resolve", () => {
  // iodéOS `2e` and /e/OS `zirconia` are the same 2020 hardware; `emerald` is
  // the distinct 2021 batch.
  assert.equal(canonicalCodename("teracube", "2e"), "zirconia");
  assert.equal(canonicalCodename("teracube", "emerald"), "emerald");
});

test("brands map to manufacturers", () => {
  assert.equal(vendorForBrand("Poco"), "xiaomi");
  assert.equal(vendorForBrand("POCO"), "xiaomi");
  assert.equal(vendorForBrand("Redmi"), "xiaomi");
  assert.equal(vendorForBrand("Xiaomi"), "xiaomi");
  assert.equal(vendorForBrand("realme"), "realme");
  assert.equal(vendorForBrand("ZUK"), "lenovo");
  assert.equal(vendorForBrand("LGE"), "lg");
  assert.equal(vendorForBrand("Amazon"), "amazon");
  assert.equal(vendorForBrand("SDMC"), "sdmc");
  assert.equal(vendorForBrand("Ulefone"), "ulefone");
  assert.equal(vendorForBrand("Daylight"), "daylight");
  assert.equal(vendorForBrand("onn."), "walmart");
  assert.equal(vendorForBrand(null), null);
});

test("retired roster entries are dropped", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.devices("devices", { enabledKey: "enabled" }),
  });

  const records = parse(
    JSON.stringify({
      devices: [
        { codename: "live", enabled: true },
        { codename: "retired", enabled: false },
        { codename: "unstated" },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.codename),
    ["live", "unstated"],
  );
});

test("dates are normalized or dropped, never passed through", () => {
  assert.equal(normalizeDate(1794674758), "2026-11-14");
  assert.equal(normalizeDate("2026-11-14"), "2026-11-14");
  assert.equal(normalizeDate("2026-11-14T10:00:00Z"), "2026-11-14");
  assert.equal(normalizeDate("not a date"), null);
  assert.equal(normalizeDate(123), null);
  assert.equal(normalizeDate(null), null);
});

test("source corrections fix upstream mislabels", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    brand: ["brand"],
    codenameCorrections: { davinci: "AI2202_QLC" },
    brandCorrections: { payton: "Motorola" },
  });

  const records = parse(
    JSON.stringify([
      { codename: "davinci", brand: "Asus", name: "Zenfone 9" },
      { codename: "payton", brand: "Xiaomi", name: "Moto X4" },
    ]),
  );

  assert.deepEqual(
    records.map((record) => [record.codename, record.brand]),
    [
      ["AI2202_QLC", "Asus"],
      ["payton", "Motorola"],
    ],
  );
});

test("malformed codenames are rejected", () => {
  assert.equal(isValidCodename("X1 - (6781)"), false);
  assert.equal(isValidCodename("AI2202_QLC"), true);
  assert.equal(isValidCodename("davinci"), true);
});
