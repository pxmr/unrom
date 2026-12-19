import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { buildDatabase } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import { buildRecord } from "../src/sources/adapter.ts";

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
