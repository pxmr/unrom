import assert from "node:assert/strict";
import { test } from "node:test";

import { parseLineageOS } from "../src/sources/lineageos.ts";

// Two documents with the same codename and a `variant` number: one build
// target, two marketed models.
const otter = JSON.stringify([
  "codename: otter\nname: 'SHIFTphone 8.0'\nvendor: SHIFT\nvariant: 1\n",
  "codename: otter\nname: 'SHIFTphone 8.1'\nvendor: SHIFT\nvariant: 2\n",
  "codename: tokay\nname: Pixel 9\nvendor: Google\n",
]);

test("LineageOS carries wiki bootloader-unlock facts as device statements", () => {
  const records = parseLineageOS(
    JSON.stringify([
      "codename: B2N\nname: 7 plus\nvendor: Nokia\nis_unlockable: false\n",
      "codename: bacon\nname: One\nvendor: OnePlus\nno_oem_unlock_switch: true\n",
      "codename: command\nname: Unlockable\nvendor: Example\ncustom_unlock_cmd: |\n  fastboot oem unlock\n  fastboot reboot\n",
      "codename: guide\nname: Guided\nvendor: Example\nunlock_bootloader_guide: https://example.com/unlock\n",
      "codename: dopinder\nname: Conflict\nvendor: Example\nis_unlockable: false\ncustom_unlock_cmd: fastboot flashing unlock\n",
      "codename: tokay\nname: Pixel 9\nvendor: Google\n",
    ]),
  );
  const line = (codename: string) =>
    records.find((record) => record.codename === codename);
  assert.equal(line("B2N")?.bootloaderUnlock?.status, "unsupported");
  assert.equal(
    line("B2N")?.bootloaderUnlock?.summary,
    "LineageOS wiki marks this device as not unlockable.",
  );
  assert.equal(
    line("B2N")?.bootloaderUnlock?.sourceUrl,
    "https://wiki.lineageos.org/devices/B2N/",
  );
  assert.equal(line("B2N")?.bootloaderUnlock?.guideUrl, null);
  assert.equal(line("bacon")?.bootloaderUnlock?.status, "conditional");
  assert.equal(line("command")?.bootloaderUnlock?.status, "supported");
  assert.equal(
    line("command")?.bootloaderUnlock?.summary,
    "LineageOS wiki provides a device-specific bootloader unlock command: fastboot oem unlock fastboot reboot.",
  );
  assert.equal(line("guide")?.bootloaderUnlock?.status, "supported");
  assert.equal(
    line("guide")?.bootloaderUnlock?.guideUrl,
    "https://example.com/unlock",
  );
  assert.equal(line("dopinder")?.bootloaderUnlock?.status, "unsupported");
  assert.equal(line("tokay")?.bootloaderUnlock, null);
});

test("LineageOS merges variant documents into one device", () => {
  const records = parseLineageOS(otter);
  const otters = records.filter((record) => record.codename === "otter");

  assert.equal(otters.length, 1);
  assert.equal(otters[0]?.name, "SHIFTphone 8.0");
  assert.deepEqual(otters[0]?.names, ["SHIFTphone 8.0", "SHIFTphone 8.1"]);
  assert.equal(otters[0]?.brand, "SHIFT");
  assert.equal(
    otters[0]?.referenceUrl,
    "https://wiki.lineageos.org/devices/otter/",
  );
  assert.equal(otters[0]?.referenceKind, "derived");
});

test("LineageOS keeps separate codenames separate", () => {
  const records = parseLineageOS(otter);
  assert.deepEqual(
    records.map((record) => record.codename),
    ["otter", "tokay"],
  );
  assert.deepEqual(records[1]?.names, ["Pixel 9"]);
});

test("LineageOS attaches the newest build's date and patch level", () => {
  const records = parseLineageOS(
    JSON.stringify({
      documents: [
        "codename: otter\nname: 'SHIFTphone 8.0'\nvendor: SHIFT\n",
        "codename: tokay\nname: Pixel 9\nvendor: Google\n",
      ],
      builds: [
        {
          codename: "otter",
          date: "2026-11-15",
          securityPatch: "2026-11-01",
          sdkLevel: 36,
        },
      ],
    }),
  );

  const line = (codename: string) =>
    records.find((record) => record.codename === codename);
  assert.equal(line("otter")?.hasBuild, true);
  assert.equal(line("otter")?.buildDate, "2026-11-15");
  assert.equal(line("otter")?.securityPatch, "2026-11-01");
  assert.equal(line("otter")?.androidVersion, "16");
  // The wiki keeps historical device pages. Without an OTA build the wiki
  // names the device but does not prove current support, so no edge is built.
  assert.equal(line("tokay")?.hasBuild, false);
  assert.equal(line("tokay")?.buildDate, null);
  assert.equal(line("tokay")?.securityPatch, null);
  assert.equal(line("tokay")?.androidVersion, null);
});
