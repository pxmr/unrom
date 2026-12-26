import assert from "node:assert/strict";
import { test } from "node:test";

import { parseSource } from "./support/source.ts";

test("2by2 keeps the branch rosters apart but names the brand", () => {
  const records = parseSource("2by2.json", {
    devices: [
      {
        codename: "M06",
        manufacturer: "FCNT",
        name: "arrows We2 Plus",
      },
    ],
  });

  assert.equal(records.length, 1);
  assert.equal(records[0]?.romId, "2by2-project");
  assert.equal(records[0]?.codename, "M06");
  assert.equal(records[0]?.brand, "FCNT");
  assert.equal(
    records[0]?.referenceUrl,
    "https://github.com/2by2-Project/android_vendor_2by2-ota/blob/main/devices.json",
  );
});

test("Project Sakura drops retired entries", () => {
  const records = parseSource("sakura.json", [
    { codename: "zorn", name: "Poco F7 Pro", brand: "Poco", active: true },
    { codename: "old", name: "Retired", brand: "Poco", active: false },
  ]);

  assert.deepEqual(
    records.map((record) => record.codename),
    ["zorn"],
  );
});

test("GenesisOS keeps unmaintained devices with an unsupported lifecycle", () => {
  const records = parseSource("genesisos.json", {
    devices: [
      { name: "Poco F5", codename: "marble" },
      { name: "Poco F4", codename: "munch", isMaintained: false },
    ],
  });

  assert.deepEqual(
    records.map((record) => record.codename),
    ["marble", "munch"],
  );
  assert.equal(records[0]?.name, "Poco F5");
  assert.equal(records[0]?.lifecycle, null);
  assert.equal(records[1]?.lifecycle?.status, "unsupported");
  assert.equal(records[1]?.lifecycle?.summary, "not maintained");
});

test("WitAqua reads the devices wrapper and brand", () => {
  const records = parseSource("witaqua.json", {
    devices: [{ name: "Pixel 6a", codename: "bluejay", brand: "Google" }],
  });

  assert.equal(records[0]?.codename, "bluejay");
  assert.equal(records[0]?.brand, "Google");
});

test("EtherealOS reads the A14 device array", () => {
  const records = parseSource("etherealos.json", [
    { codename: "onclite", brand: "Xiaomi", name: "Redmi 7" },
    { codename: "RMX2020", brand: "Realme", name: "C3" },
  ]);

  assert.deepEqual(
    records.map((record) => record.codename),
    ["onclite", "RMX2020"],
  );
  assert.equal(
    records[0]?.referenceUrl,
    "https://github.com/Ethereal-OS/Ethereal-Devices/blob/A14/devices.json",
  );
});

test("Clover builds the site's lowercase route for Asteroids", () => {
  const records = parseSource("clover.json", [
    { codename: "Asteroids", name: "Nothing Phone 3a/Pro", brand: "Nothing" },
    { codename: "pong", name: "Nothing Phone 2", brand: "Nothing" },
  ]);

  assert.deepEqual(records.map((record) => record.codename).sort(), [
    "asteroids",
    "pong",
  ]);
  assert.equal(
    records[0]?.referenceUrl,
    "https://thecloverproject.com/download/asteroids",
  );
});

test("Clover attaches the site's last build date", () => {
  const records = parseSource(
    "clover.json",
    JSON.stringify({
      roster: JSON.stringify([
        { codename: "cancunf", name: "Moto G54", brand: "Motorola" },
        { codename: "pong", name: "Nothing Phone 2", brand: "Nothing" },
      ]),
      releases: [
        { codename: "cancunf", release: "10 Jun 2026" },
        { codename: "pong", release: "20 Sept 2025" },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.buildDate),
    ["2026-06-10", "2025-09-20"],
  );
});
