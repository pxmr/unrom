import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";
import { buildDatabase } from "../src/build/database.ts";
import type { DeviceSeed } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import {
  EXCLUDED_CODENAMES,
  canonicalCodename,
  isExcludedCodename,
} from "../src/data/identity.ts";
import { buildRecord } from "../src/sources/adapter.ts";
import { parseAllSources } from "../src/validate.ts";

test("source-specific build targets resolve to the canonical device", () => {
  assert.equal(canonicalCodename("google", "bramble-los"), "bramble");
  assert.equal(canonicalCodename("oneplus", "oneplus-nord-n30"), "larry");
});

test("renamed codenames resolve to the canonical device", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const result = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    // LineageOS calls the Xiaomi Mi 8 SE `xmsirius`; `sirius` is a rename.
    const alias = result.aliases.find((entry) => entry.alias === "sirius");
    assert.ok(alias, "sirius alias missing");
    assert.equal(alias.vendor, "xiaomi");
    assert.equal(alias.codename, "xmsirius");

    const device = api.getDevice("xiaomi", "sirius");
    assert.equal(device?.codename, "xmsirius");
    assert.ok(device?.aliases.includes("sirius"));

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("compatibility groups share one build's coverage", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const result = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    // `sweetin` is a group member, not a rename.
    assert.equal(
      result.aliases.some((entry) => entry.alias === "sweetin"),
      false,
    );

    const sweet = api.getDevice("xiaomi", "sweet");
    const sweetin = api.getDevice("xiaomi", "sweetin");
    assert.deepEqual(sweet?.group, ["sweet", "sweetin"]);
    assert.deepEqual(sweetin?.group, ["sweet", "sweetin"]);
    // Every member inherits the group's ROMs, so the sets are equal.
    assert.equal(sweet?.roms.length, sweetin?.roms.length);
    assert.ok(
      sweetin?.roms.some((rom) => rom.inheritedFrom === "sweet"),
      "members should record the covering codename",
    );

    // `mojito`/`sunny` is symmetric: both trees assert both codenames.
    const mojito = api.getDevice("xiaomi", "mojito");
    const sunny = api.getDevice("xiaomi", "sunny");
    assert.deepEqual(mojito?.group, ["mojito", "sunny"]);
    assert.deepEqual(sunny?.group, ["mojito", "sunny"]);
    assert.equal(mojito?.roms.length, sunny?.roms.length);

    // Search finds each member as its own device.
    assert.deepEqual(
      api.listDevices("sweetin").map((entry) => entry.codename),
      ["sweetin"],
    );

    // The home page's top list samples one device per brand, so it does not
    // collapse into a single vendor's largest support matrix.
    const topVendors = api
      .getSummary()
      .topDevices.map((device) => device.vendor);
    assert.equal(new Set(topVendors).size, topVendors.length);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("canonical names come from the registry", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    // One codename can name several models; the first is the display name.
    const sweet = api.getDevice("xiaomi", "sweet");
    assert.deepEqual(sweet?.names, [
      "Redmi Note 10 Pro",
      "Redmi Note 10 Pro Max",
    ]);
    assert.equal(sweet?.name, "Redmi Note 10 Pro");

    // A device no roster names still gets its canonical name.
    assert.equal(api.getDevice("xiaomi", "elish")?.name, "Xiaomi Pad 5 Pro");

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("search groups devices, brands and ROMs", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    const empty = api.search("   ");
    assert.deepEqual(empty.totals, { devices: 0, brands: 0, roms: 0 });

    const sweet = api.search("sweet");
    assert.ok(sweet.devices.length > 0);
    assert.ok(sweet.devices.some((device) => device.codename === "sweet"));
    assert.ok(sweet.roms.length > 0);
    assert.ok(sweet.roms.every((rom) => rom.deviceCount > 0));
    assert.ok(
      sweet.devices.every((device) =>
        [device.name ?? "", device.codename, device.vendor]
          .join(" ")
          .toLowerCase()
          .includes("sweet"),
      ),
    );

    const xiaomi = api.search("xiaomi");
    assert.ok(xiaomi.brands.some((brand) => brand.vendor === "xiaomi"));

    // Alternate model names are searchable, not only the first name.
    const alternate = api.search("Redmi Note 10 Pro Max");
    assert.ok(alternate.devices.some((device) => device.codename === "sweet"));

    // Ranking considers the whole match set, not the first 200 by name.
    const matches = api.listDevicesPage({ query: "a" });
    const best = Math.max(...matches.map((device) => device.roms.length));
    assert.equal(api.search("a").devices[0]?.roms.length, best);

    // Search and the ROM pages agree on variant-inclusive device counts.
    const lineageos = api
      .listRomSummaries()
      .find((rom) => rom.id === "lineageos");
    assert.ok(lineageos);
    assert.equal(
      api.search("lineageos").roms.find((rom) => rom.id === "lineageos")
        ?.deviceCount,
      lineageos.deviceCount,
    );

    const catalogue = api.search("aokp");
    assert.equal(catalogue.totals.devices, 0);
    assert.equal(catalogue.roms[0]?.name, "AOKP");
    assert.equal(catalogue.roms[0]?.deviceCount, 0);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a catalogue row merges into the same device under another vendor", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  try {
    const dbPath = join(dir, "unrom.sqlite");
    const records = [
      // Google brands the Nexus 7; the catalogue lists Asus, which built it.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "flo",
        brand: "Google",
        name: "Nexus 7 (2013)",
      }),
      // A codename shared by two different models stays split.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "apollo",
        brand: "Xiaomi",
        name: "Mi 10T",
      }),
    ];
    const catalog: DeviceSeed[] = [
      { vendor: "asus", codename: "flo", names: ["Nexus 7 (2013)"] },
      { vendor: "zte", codename: "apollo", names: ["N9101"] },
      // A catalogue-only device with a generic name has no mapped row to
      // merge into, so it stays.
      { vendor: "nokia", codename: "redwood", names: ["Smart TV"] },
    ];
    buildDatabase(records, dbPath, catalog);

    const db = new Database(dbPath, { readonly: true });
    const vendors = (codename: string) =>
      (
        db
          .prepare(
            "select vendor from devices where codename = ? order by vendor",
          )
          .all(codename) as Array<{ vendor: string }>
      ).map((row) => row.vendor);

    assert.deepEqual(vendors("flo"), ["google"]);
    const apollo = vendors("apollo");
    assert.ok(
      apollo.includes("xiaomi") && apollo.includes("zte"),
      apollo.join(","),
    );
    // A catalogue-only row with no mapped match is left in place.
    assert.ok(vendors("redwood").includes("nokia"));
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a source naming the manufacturer keeps the curated vendor", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  try {
    const dbPath = join(dir, "unrom.sqlite");
    const records = [
      // Huawei built the Nexus 6P; Google is the device's brand.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "angler",
        brand: "Huawei",
        name: "Nexus 6P",
      }),
      // A codename shared with a different device must keep its own vendor.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "sirius",
        brand: "Xiaomi",
        name: "Mi 8 SE",
      }),
    ];
    buildDatabase(records, dbPath);

    const db = new Database(dbPath, { readonly: true });
    const vendors = (codename: string) =>
      (
        db
          .prepare("select vendor from devices where codename = ?")
          .all(codename) as Array<{ vendor: string }>
      ).map((row) => row.vendor);

    assert.deepEqual(vendors("angler"), ["google"]);
    // The registry's `sirius` is an Xperia, so the Mi 8 SE name does not match
    // it: the record keeps Xiaomi's own `xmsirius` device instead.
    assert.deepEqual(vendors("sirius"), ["sony"]);
    assert.deepEqual(vendors("xmsirius"), ["xiaomi"]);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("cross-vendor collisions resolve to distinct devices", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(records, dbPath);
    const db = new Database(dbPath, { readonly: true });
    const vendors = (codename: string) =>
      (
        db
          .prepare(
            "select vendor from devices where codename = ? order by vendor",
          )
          .all(codename) as Array<{ vendor: string }>
      ).map((row) => row.vendor);

    // `sirius` is Sony's Xperia Z2; Xiaomi's Mi 8 SE is aliased to `xmsirius`.
    assert.deepEqual(vendors("sirius"), ["sony"]);
    assert.deepEqual(vendors("xmsirius"), ["xiaomi"]);

    // A Xiaomi Mi 8 SE PixelExperience edge must land on `xmsirius`.
    const onXmsirius = db
      .prepare(
        "select count(*) c from rom_devices where codename = 'xmsirius' and rom_id = 'pixelexperience'",
      )
      .get() as { c: number };
    assert.equal(onXmsirius.c, 1);

    // `tulip` and `oscar` are shared across vendors and must stay separate. The
    // brand-less records for them are seeded to their known vendor.
    assert.deepEqual(vendors("tulip"), ["xiaomi", "zte"]);
    assert.deepEqual(vendors("oscar"), ["oneplus", "realme"]);

    // A record that leaves a device unattributed is a build failure, not a
    // test assertion: `server/src/build/audit.ts` runs once per build and
    // names the roster to fix. Its rules are covered in `audit.test.ts`.

    // Emulator images and unified build targets never become devices.
    for (const codename of EXCLUDED_CODENAMES) {
      const found = db
        .prepare("select 1 from devices where codename = ?")
        .get(codename);
      assert.equal(
        found,
        undefined,
        `excluded codename became a device: ${codename}`,
      );
    }
    // GSI targets are matched by shape, not only by the literal list.
    for (const codename of ["gsi", "gsi_gapps", "treble_gsi", "gsi_arm64"]) {
      assert.equal(isExcludedCodename(codename), true, codename);
      assert.equal(
        db.prepare("select 1 from devices where codename = ?").get(codename),
        undefined,
        `GSI became a device: ${codename}`,
      );
    }
    assert.equal(
      db.prepare("select 1 from devices where vendor = 'generic'").get(),
      undefined,
      "generic vendor namespace leaked into devices",
    );
    // Entries retired upstream (`enabled: false`) remain visible only as
    // unsupported lifecycle statements, not as current support.
    const pong = db
      .prepare(
        "select lifecycle_status from rom_devices where rom_id = 'mistos' and codename = 'Pong'",
      )
      .get() as { lifecycle_status: string | null } | undefined;
    assert.equal(
      pong?.lifecycle_status,
      "unsupported",
      "a disabled roster entry lost its unsupported lifecycle",
    );
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
