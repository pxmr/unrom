import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { buildDatabase } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import {
  buildRecord,
  createParser,
  selectors,
} from "../src/sources/adapter.ts";
import { parseEvolutionX } from "../src/sources/evolutionx.ts";
import { parsePixelExperience } from "../src/sources/pixelexperience.ts";
import { parseTequilaOS } from "../src/sources/tequila.ts";
import { parseYaap } from "../src/sources/yaap.ts";

test("a lifecycle statement labels one pair without removing it", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "eos",
          romName: "/e/OS",
          codename: "vayu",
          name: "POCO X3 Pro",
          brand: "Xiaomi",
          referenceUrl: "https://doc.e.foundation/devices/vayu/",
          lifecycle: {
            status: "unsupported",
            summary: "legacy — unsupported",
            sourceUrl: "https://doc.e.foundation/devices",
          },
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "vayu",
          name: "POCO X3 Pro",
          brand: "Xiaomi",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const detail = api.getDevice("xiaomi", "vayu");
    const eos = detail?.roms.find((rom) => rom.id === "eos");
    const lineage = detail?.roms.find((rom) => rom.id === "lineageos");
    assert.deepEqual(eos?.lifecycle, {
      status: "unsupported",
      summary: "legacy — unsupported",
      sourceUrl: "https://doc.e.foundation/devices",
    });
    // The statement is about /e/OS on this device, not the device or other ROMs.
    assert.equal(lineage?.lifecycle, null);

    // The option index and mapping export carry the same fact.
    const option = api
      .listOptionsPage({ rom: "eos" })
      .options.find((entry) => entry.codename === "vayu");
    assert.equal(option?.lifecycle?.status, "unsupported");
    const mapping = api
      .listMappings()
      .find((entry) => entry.romId === "eos" && entry.codename === "vayu");
    assert.equal(mapping?.lifecycle?.summary, "legacy — unsupported");

    // Legacy/unsupported pairs do not count as current ROM support or chips.
    const browse = api
      .listDevicesPage({ query: "vayu" })
      .find((device) => device.codename === "vayu");
    assert.deepEqual(
      browse?.roms.map((rom) => rom.id),
      ["lineageos"],
    );
    const rom = api.getRom("eos");
    assert.equal(rom?.deviceCount, 0);
    assert.deepEqual(rom?.devices, []);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a mapped source status field becomes a per-device lifecycle statement", () => {
  const parse = createParser({
    id: "example",
    romName: "Example",
    file: "example.json",
    select: selectors.array,
    lifecycle: {
      field: "status",
      sourceUrl: "https://example.com/devices.json",
      values: {
        active: { status: "supported", summary: "Active" },
        inactive: { status: "unsupported", summary: "Inactive" },
      },
    },
  });
  const records = parse(
    JSON.stringify([
      { codename: "one", status: "Active" },
      { codename: "two", status: "Inactive" },
      { codename: "three", status: "Unknown" },
    ]),
  );

  assert.equal(records[0]?.lifecycle?.status, "supported");
  assert.equal(records[0]?.lifecycle?.summary, "Active");
  assert.equal(
    records[0]?.lifecycle?.sourceUrl,
    "https://example.com/devices.json",
  );
  assert.equal(records[1]?.lifecycle?.status, "unsupported");
  assert.equal(records[2]?.lifecycle, null);
});

test("custom parsers record explicit lifecycle fields", () => {
  const evolution = parseEvolutionX(
    JSON.stringify([
      {
        codename: "Asteroids",
        filename: "EvolutionX-17.0-20261122-Asteroids-12.4-Official.zip",
        currently_maintained: false,
        sourceUrl:
          "https://github.com/Evolution-X/OTA/blob/cnb/builds/Asteroids.json",
      },
    ]),
  );
  assert.equal(evolution[0]?.androidVersion, "17");
  assert.equal(evolution[0]?.lifecycle?.status, "unsupported");
  assert.equal(evolution[0]?.lifecycle?.summary, "not currently maintained");

  const tequila = parseTequilaOS(
    JSON.stringify({
      Xiaomi: {
        vayu: { name: "POCO X3 Pro", discontinued: true },
        sweet: { name: "Redmi Note 10 Pro", discontinued: false },
      },
    }),
  );
  assert.deepEqual(
    tequila.map((record) => record.lifecycle?.status),
    ["unsupported", "supported"],
  );

  const yaap = parseYaap(
    JSON.stringify({
      files: [
        {
          path: "oriole/oriole.json",
          device: { status: "Active", name: "Pixel 6" },
        },
      ],
    }),
  );
  assert.equal(yaap[0]?.lifecycle?.status, "supported");
  assert.equal(yaap[0]?.lifecycle?.summary, "Active");
});

test("PixelExperience derives lifecycle from per-version deprecated flags", () => {
  const records = parsePixelExperience(
    JSON.stringify([
      {
        codename: "DRG",
        name: "6.1 Plus",
        brand: "Nokia",
        supported_versions: [
          { version_code: "thirteen", deprecated: true },
          { version_code: "fourteen", deprecated: false },
        ],
      },
      {
        codename: "NB1",
        name: "8",
        brand: "Nokia",
        supported_versions: [
          { version_code: "twelve", deprecated: true },
          { version_code: "thirteen", deprecated: true },
        ],
      },
    ]),
  );

  assert.equal(records[0]?.androidVersion, "14");
  assert.equal(records[0]?.lifecycle?.status, "supported");
  assert.equal(
    records[0]?.lifecycle?.summary,
    "at least one listed version is not deprecated",
  );
  assert.equal(records[1]?.androidVersion, "13");
  assert.equal(records[1]?.lifecycle?.status, "unsupported");
  assert.equal(
    records[1]?.lifecycle?.summary,
    "all listed versions are deprecated",
  );
  assert.equal(
    records[0]?.lifecycle?.sourceUrl,
    "https://github.com/PixelExperience/official_devices/blob/master/devices.json",
  );
});
