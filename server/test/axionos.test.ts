import assert from "node:assert/strict";
import { test } from "node:test";

import { parseAxionOs } from "../src/sources/axionos.ts";

test("AxionOS parses devices and their active/inactive status", () => {
  const records = parseAxionOs(
    JSON.stringify({
      schema: 2,
      devices: [
        {
          codename: "oriole",
          name: "Google Pixel 6",
          brand: "google",
          status: "active",
        },
        {
          codename: "beryllium",
          name: "POCO F1",
          brand: "xiaomi",
          status: "inactive",
        },
        {
          codename: "Tetris",
          name: "POCO F7",
          brand: "xiaomi",
          status: "active",
        },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.codename),
    ["oriole", "Tetris"],
  );
  assert.deepEqual(
    records.map((record) => record.name),
    ["Google Pixel 6", "POCO F7"],
  );
  assert.deepEqual(
    records.map((record) => record.lifecycle?.status),
    ["supported", "supported"],
  );
  assert.equal(
    records[0]?.referenceUrl,
    "https://www.axionos.org/download/oriole",
  );
});
