import assert from "node:assert/strict";
import { test } from "node:test";

import { parseBaikalOS } from "../src/sources/baikalos.ts";

test("BaikalOS parses OTA documents and keeps the newest build", () => {
  const raw = JSON.stringify({
    files: [
      {
        path: "beryllium.json",
        device: {
          response: [
            {
              device: "Poco F1",
              oem: "",
              timestamp: 1700000000,
              buildtype: "UNOFFICIAL",
            },
            {
              device: "Poco F1",
              oem: "",
              timestamp: 1762496158,
              buildtype: "OFFICIAL",
            },
          ],
        },
      },
      {
        path: "redwood.json",
        device: {
          response: [
            {
              device: "Poco X5 Pro 5G",
              oem: "",
              timestamp: 1762494741,
              buildtype: "OFFICIAL",
            },
          ],
        },
      },
      { path: "README.md", device: {} },
    ],
  });

  const records = parseBaikalOS(raw);
  assert.deepEqual(
    records.map((record) => record.codename),
    ["beryllium", "redwood"],
  );
  assert.equal(records[0]?.name, "Poco F1");
  assert.equal(records[0]?.buildDate, "2025-11-07");
  assert.equal(records[0]?.buildKind, "official");
  assert.equal(records[0]?.hasBuild, true);
  assert.equal(
    records[0]?.referenceUrl,
    "https://github.com/BaikalOS/android_vendor_BaikalOTA/blob/13.0/beryllium.json",
  );
  assert.equal(records[1]?.name, "Poco X5 Pro 5G");
});
