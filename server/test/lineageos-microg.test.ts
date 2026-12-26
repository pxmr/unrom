import assert from "node:assert/strict";
import { test } from "node:test";

import {
  androidVersionFromLineageRelease,
  latestMicroGBuild,
  parseLineageOSMicroG,
} from "../src/sources/lineageos-microg.ts";

test("LineageOS for microG parses the build host index", () => {
  const records = parseLineageOSMicroG(`
<tr class="file">
  <td><a href="./tokay/"><span class="name">tokay/</span></a></td>
  <td>&mdash;</td>
  <td class="timestamp hideable"><time datetime="2026-11-19T14:21:58Z">11/19/2026</time></td>
</tr>
<tr class="file">
  <td><a href="./FP5/"><span class="name">FP5/</span></a></td>
  <td>&mdash;</td>
  <td class="timestamp hideable"><time datetime="2026-11-23T08:03:11Z">11/23/2026</time></td>
</tr>
<tr class="file">
  <td><a href="./builds/"><span class="name">builds/</span></a></td>
  <td>&mdash;</td>
  <td class="timestamp hideable"><time datetime="2026-11-27T00:00:00Z">11/27/2026</time></td>
</tr>
<tr class="file">
  <td><a href="./IodeOS/"><span class="name">IodeOS/</span></a></td>
  <td>&mdash;</td>
  <td class="timestamp hideable"><time datetime="2026-11-27T00:00:00Z">11/27/2026</time></td>
</tr>
<tr class="file">
  <td><a href="./LineageOS/"><span class="name">LineageOS/</span></a></td>
  <td>&mdash;</td>
  <td class="timestamp hideable"><time datetime="2026-11-27T00:00:00Z">11/27/2026</time></td>
</tr>
<tr class="file">
  <td><a href="./tokay/"><span class="name">tokay/</span></a></td>
  <td>&mdash;</td>
  <td class="timestamp hideable"><time datetime="2026-11-19T14:21:58Z">11/19/2026</time></td>
</tr>
`);

  assert.deepEqual(
    records.map((record) => record.codename),
    ["tokay", "FP5"],
  );
  assert.equal(
    records[0]?.referenceUrl,
    "https://download.lineage.microg.org/tokay/",
  );
  assert.equal(
    records[1]?.referenceUrl,
    "https://download.lineage.microg.org/FP5/",
  );
  // The row's timestamp is the newest build for the device.
  assert.deepEqual(
    records.map((record) => record.buildDate),
    ["2026-11-19", "2026-11-23"],
  );
});

test("a row without a usable timestamp keeps the claim, undated", () => {
  const records = parseLineageOSMicroG(`
<tr class="file">
  <td><a href="./sunfish/"><span class="name">sunfish/</span></a></td>
</tr>
`);

  assert.equal(records.length, 1);
  assert.equal(records[0]?.buildDate, null);
});

test("LineageOS for microG reads the newest build's Android version", () => {
  const records = parseLineageOSMicroG(
    JSON.stringify({
      page: `
<tr class="file">
  <td><a href="./a21s/"><span class="name">a21s/</span></a></td>
  <td class="timestamp hideable"><time datetime="2026-12-11T12:00:00Z">12/11/2026</time></td>
</tr>
<tr class="file">
  <td><a href="./old/"><span class="name">old/</span></a></td>
  <td class="timestamp hideable"><time datetime="2021-03-01T12:00:00Z">03/01/2021</time></td>
</tr>`,
      versions: [
        { codename: "a21s", androidVersion: "17" },
        { codename: "old", androidVersion: null },
      ],
    }),
  );

  assert.equal(records[0]?.androidVersion, "17");
  assert.equal(records[1]?.androidVersion, null);
});

test("LineageOS for microG picks the newest build file by date", () => {
  const html = `
<a href="./lineage-24.0-20261101-microG-a21s.zip">old 24</a>
<a href="./lineage-23.2-20261201-microG-a21s.zip">newer 23</a>
<a href="./lineage-23.2-20261001-microG-a21s.zip">old 23</a>
<a href="./lineage-24.0-20261101-microG-a21s.zip.sha256sum">hash</a>`;

  assert.deepEqual(latestMicroGBuild(html), {
    lineageVersion: "23.2",
    androidVersion: "16",
    filename: "lineage-23.2-20261201-microG-a21s.zip",
  });
  assert.equal(latestMicroGBuild("<p>no builds</p>"), null);
  assert.equal(androidVersionFromLineageRelease("18.1"), "11");
  assert.equal(androidVersionFromLineageRelease("24.0"), "17");
  assert.equal(androidVersionFromLineageRelease("99.0"), null);
});
