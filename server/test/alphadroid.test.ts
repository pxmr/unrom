import assert from "node:assert/strict";
import { test } from "node:test";

import {
  parseAlphaDroid,
  parseAlphaDroidJson,
} from "../src/sources/alphadroid.ts";

test("AlphaDroid parses grouped codenames and corrects upstream typos", () => {
  const records = parseAlphaDroid(`
# Device List

## Google
- **Pixel 6a (oriole)**

## OnePlus
- **OnePlus 8 Series (instanoodle, instanoodlep, kebab)**

## Xiaomi
- **Poco F6 (poridot)**
- **Redmi Note 8/8T (ginkgo/willow)**
`);

  assert.deepEqual(records.map((record) => record.codename).sort(), [
    "bluejay",
    "ginkgo",
    "instantnoodle",
    "instantnoodlep",
    "kebab",
    "peridot",
    "willow",
  ]);
  assert.equal(
    records.find((record) => record.codename === "bluejay")?.name,
    "Pixel 6a",
  );
  assert.equal(
    records.find((record) => record.codename === "kebab")?.reportedCodename,
    "instantnoodle",
  );
  assert.equal(
    records.find((record) => record.codename === "instantnoodle")
      ?.reportedCodename,
    null,
  );
  assert.equal(
    records.find((record) => record.codename === "peridot")?.brand,
    "Xiaomi",
  );
});

test("AlphaDroid parses the website build index", () => {
  const records = parseAlphaDroidJson(
    JSON.stringify({
      devices: [
        {
          name: "astonc.json",
          data: {
            response: [{ oem: "OnePlus", device: "astonc", version: "4.7" }],
          },
        },
        {
          name: "akita.json",
          data: {
            response: [
              { oem: "Google", device: "Pixel 8a (akita)", version: "4.5" },
            ],
          },
        },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.codename),
    ["astonc", "akita"],
  );
  assert.deepEqual(
    records.map((record) => record.name),
    [null, "Pixel 8a (akita)"],
  );
  assert.deepEqual(
    records.map((record) => record.brand),
    ["OnePlus", "Google"],
  );
  assert.equal(
    records[0]?.referenceUrl,
    "https://alphadroid.org/#devices?codename=astonc",
  );
});

test("AlphaDroid takes the newest build the site lists", () => {
  const records = parseAlphaDroidJson(
    JSON.stringify({
      devices: [
        {
          name: "peridot.json",
          data: {
            response: [
              {
                oem: "Xiaomi",
                device: "peridot",
                timestamp: 1700000000,
                os_patch_level: "2023-11-01",
                buildtype: "Unofficial",
              },
              {
                oem: "Xiaomi",
                device: "peridot",
                timestamp: 1749340800,
                os_patch_level: "2025-06-01",
                buildtype: "Official",
              },
            ],
          },
        },
      ],
    }),
  );

  assert.equal(records[0]?.buildDate, "2025-06-08");
  assert.equal(records[0]?.securityPatch, "2025-06-01");
  assert.equal(records[0]?.buildKind, "official");
});

test("AlphaDroid does not treat a flavour buildtype as official", () => {
  const records = parseAlphaDroidJson(
    JSON.stringify({
      devices: [
        {
          name: "beryllium.json",
          data: {
            response: [
              {
                oem: "Xiaomi",
                device: "Poco F1",
                timestamp: 1697409548,
                buildtype: "vanilla",
              },
            ],
          },
        },
      ],
    }),
  );

  assert.equal(records[0]?.buildKind, "unknown");
});
