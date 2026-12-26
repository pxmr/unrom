import assert from "node:assert/strict";
import { test } from "node:test";

import { parseBlackIron } from "../src/sources/blackiron.ts";
import { parseProjectInfinityX } from "../src/sources/projectinfinityx.ts";
import { parseSparkOS } from "../src/sources/sparkos.ts";
import { parseYaap } from "../src/sources/yaap.ts";

test("YAAP reads the per-device files and drops retired statuses", () => {
  const records = parseYaap(
    JSON.stringify({
      files: [
        {
          path: "cancunf/cancunf.json",
          device: { name: "Motorola moto G54 5G", status: "Active" },
        },
        {
          path: "old/old.json",
          device: { name: "Retired Device", status: "Inactive" },
        },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.codename),
    ["cancunf"],
  );
  assert.equal(records[0]?.name, "Motorola moto G54 5G");
  assert.equal(
    records[0]?.referenceUrl,
    "https://github.com/yaap/device-info/blob/master/cancunf/cancunf.json",
  );
});

test("Black Iron parses raw build text, including malformed files", () => {
  const records = parseBlackIron(
    JSON.stringify({
      files: [
        { path: "builds/sweet.json", text: '{"status":"Active",' },
        { path: "builds/stone.json", text: '{"status":"Active"} {"status":' },
        { path: "builds/old.json", text: '{"status":"Inactive"}' },
        { path: "builds/bad.json", text: '{"error":true}' },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.codename),
    ["sweet", "stone"],
  );
  assert.equal(
    records[0]?.referenceUrl,
    "https://github.com/Black-Iron-Project/OTA/blob/z16/builds/sweet.json",
  );
});

test("Black Iron reads the build datetime field", () => {
  const records = parseBlackIron(
    JSON.stringify({
      files: [
        {
          path: "builds/pong.json",
          text: '{"status":"Active","datetime":20250609,"filename":"x.zip"}',
        },
        {
          path: "builds/stone.json",
          text: '{"status":"Active","datetime":1708330796}',
        },
        {
          path: "builds/sweet.json",
          text: '{"status":"Active","datetime":0411}',
        },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.buildDate),
    ["2025-06-09", "2024-02-19", null],
  );
});

test("SparkOS reads the roster embedded in the download page", () => {
  const page = `<html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(
    {
      props: {
        pageProps: {
          devices: [
            {
              codename: "davinci",
              vendor: "Xiaomi",
              model: "Redmi K20",
              active: true,
            },
            {
              codename: "retired",
              vendor: "Xiaomi",
              model: "Retired",
              active: false,
            },
          ],
        },
      },
    },
  )}</script></body></html>`;

  const records = parseSparkOS(page);

  assert.deepEqual(
    records.map((record) => record.codename),
    ["davinci"],
  );
  assert.equal(records[0]?.name, "Redmi K20");
  assert.equal(records[0]?.brand, "Xiaomi");
  assert.equal(records[0]?.referenceUrl, "https://spark-os.tech/download");
  assert.equal(records[0]?.lifecycle?.status, "supported");
  assert.equal(records[0]?.lifecycle?.summary, "active");
});

test("Project Infinity X attaches the newest build date and Android branch", () => {
  const records = parseProjectInfinityX(
    JSON.stringify({
      devices: [
        { codename: "Galaxian", devicemodel: "Nothing Phone (3a) Lite" },
        { codename: "other", devicemodel: "Other" },
      ],
      builds: [
        {
          codename: "Galaxian",
          buildDate: "2026-12-04",
          androidVersion: "17",
          filename:
            "Project_Infinity-X-4.3-Galaxian-04.12.2026-GAPPS-OFFICIAL.zip",
        },
      ],
    }),
  );

  assert.equal(records[0]?.buildDate, "2026-12-04");
  assert.equal(records[0]?.androidVersion, "17");
  assert.equal(records[1]?.buildDate, null);
  assert.equal(records[1]?.androidVersion, null);
});

test("SparkOS attaches each device page's latest release date", () => {
  const page = `<html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(
    {
      props: {
        pageProps: {
          devices: [
            {
              codename: "davinci",
              vendor: "Xiaomi",
              model: "Redmi K20",
              active: true,
            },
          ],
        },
      },
    },
  )}</script></body></html>`;
  const records = parseSparkOS(
    JSON.stringify({
      page,
      releases: [{ codename: "davinci", release: "23 September 2023" }],
    }),
  );

  assert.equal(records[0]?.buildDate, "2023-09-23");
});
