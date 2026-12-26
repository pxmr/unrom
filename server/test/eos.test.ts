import assert from "node:assert/strict";
import { test } from "node:test";

import {
  eosDeviceVersion,
  eosInstallUnlock,
  parseEos,
  parseEosHtml,
  parseFrozenEos,
} from "../src/sources/eos.ts";

test("/e/OS parses the official devices table", () => {
  const records = parseEosHtml(`
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Xiaomi</td>
  <td class=has-tooltip data-label=Name><a href=monet/>Mi 10 Lite 5G</a><div class=name-meta><span class=chip>monet</span></div></td>
</tr>
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Google</td>
  <td data-label=Name><a href=oriole/>Pixel 6</a><span class=chip>oriole</span></td>
</tr>
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Google</td>
  <td data-label=Name><a href=oriole/>Pixel 6 duplicate</a><span class=chip>oriole</span></td>
</tr>
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Example</td>
  <td data-label=Name><a>No link</a><span class=chip>nolink</span></td>
</tr>
`);

  assert.deepEqual(
    records.map((record) => record.codename),
    ["monet", "oriole", "nolink"],
  );
  assert.deepEqual(
    records.map((record) => record.name),
    ["Mi 10 Lite 5G", "Pixel 6", "No link"],
  );
  assert.deepEqual(
    records.map((record) => record.brand),
    ["Xiaomi", "Google", "Example"],
  );
  // The row publishes its page, so the citation is observed, not a template.
  assert.equal(
    records[0]?.referenceUrl,
    "https://doc.e.foundation/devices/monet/",
  );
  assert.equal(records[0]?.referenceKind, "observed");
  // Without an anchor there is nothing to cite but the codename's page.
  assert.equal(
    records[2]?.referenceUrl,
    "https://doc.e.foundation/devices/nolink",
  );
  assert.equal(records[2]?.referenceKind, "derived");
});

test("/e/OS keeps the live roster's legacy lifecycle note", () => {
  const records = parseEosHtml(`
<tr data-device-type=phone>
  <td class=brand data-label=Brand>10.or</td>
  <td class=has-tooltip data-label=Name><a href=G/>G</a><div class=name-meta><span class=chip>G</span>
  <span class="chip chip--note"><a href=https://doc.e.foundation/what-s-e#what--does-a-discontinued-or-legacy-device-mean>legacy — unsupported</a></span></div></td>
</tr>
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Google</td>
  <td data-label=Name><a href=cheetah/>Pixel 7 Pro</a><span class=chip>cheetah</span></td>
</tr>
`);

  assert.deepEqual(records[0]?.lifecycle, {
    status: "unsupported",
    summary: "legacy — unsupported",
    sourceUrl: "https://doc.e.foundation/devices",
  });
  // Silence is not a support claim.
  assert.equal(records[1]?.lifecycle, null);
});

test("/e/OS attaches each device page's relock statement", () => {
  const page = `
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Fairphone</td>
  <td data-label=Name><a href=FP3/>Fairphone 3</a><span class=chip>FP3</span></td>
</tr>
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Google</td>
  <td data-label=Name><a href=cheetah/>Pixel 7 Pro</a><span class=chip>cheetah</span></td>
</tr>`;

  const records = parseEos(
    JSON.stringify({
      page,
      relock: [
        {
          codename: "FP3",
          status: "supported",
          summary: 'lists the bootloader as "lockable"',
          sourceUrl: "https://doc.e.foundation/devices/FP3",
          verifiedAt: "2026-11-15",
        },
        {
          codename: "cheetah",
          status: "unsupported",
          summary: 'lists the bootloader as "not lockable"',
          sourceUrl: "https://doc.e.foundation/devices/cheetah",
          verifiedAt: "2026-11-15",
        },
      ],
    }),
  );

  const line = (codename: string) =>
    records.find((record) => record.codename === codename);
  assert.equal(line("FP3")?.relock?.status, "supported");
  assert.equal(line("cheetah")?.relock?.status, "unsupported");
  assert.equal(
    line("cheetah")?.relock?.sourceUrl,
    "https://doc.e.foundation/devices/cheetah",
  );
  assert.equal(line("cheetah")?.lifecycle, null);
});

test("/e/OS attaches each install guide's unlock statement", () => {
  const page = `
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Fairphone</td>
  <td data-label=Name><a href=FP3/>Fairphone 3</a><span class=chip>FP3</span></td>
</tr>
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Asus</td>
  <td data-label=Name><a href=X00TD/>Zenfone Max Pro M1</a><span class=chip>X00TD</span></td>
</tr>`;

  const records = parseEos(
    JSON.stringify({
      page,
      relock: [],
      unlock: [
        {
          codename: "FP3",
          status: "supported",
          summary:
            "/e/OS install guide provides bootloader unlock instructions for this device.",
          sourceUrl: "https://doc.e.foundation/devices/FP3/install",
          guideUrl: null,
        },
        {
          codename: "X00TD",
          status: "conditional",
          summary:
            "/e/OS install guide warns the ASUS bootloader unlock app service is not functional and the instructions may not work.",
          sourceUrl: "https://doc.e.foundation/devices/X00TD/install",
          guideUrl: null,
        },
      ],
    }),
  );

  const line = (codename: string) =>
    records.find((record) => record.codename === codename);
  assert.deepEqual(line("FP3")?.bootloaderUnlock, {
    status: "supported",
    summary:
      "/e/OS install guide provides bootloader unlock instructions for this device.",
    sourceName: "/e/OS install guide",
    sourceUrl: "https://doc.e.foundation/devices/FP3/install",
    guideUrl: null,
  });
  assert.equal(line("X00TD")?.bootloaderUnlock?.status, "conditional");
});

test("/e/OS reads only explicit unlock statements from install guides", () => {
  const sourceUrl = "https://doc.e.foundation/devices/x/install";
  const status = (html: string) => eosInstallUnlock(html, sourceUrl)?.status;

  assert.equal(
    status(
      "<p>Now type the following command to unlock the bootloader: <code>fastboot flashing unlock</code></p>",
    ),
    "supported",
  );
  assert.equal(
    status("<p>Run the Mi Unlock app and follow its instructions.</p>"),
    "supported",
  );
  assert.equal(
    status(
      "<p>Please note ASUS bootloader unlock App service are not functional for the past couple of months.</p>",
    ),
    "conditional",
  );
  assert.equal(
    status(
      "<p>Caution: Please note LG has stopped officially supporting the unlocking of its bootloader.</p>",
    ),
    "conditional",
  );
  assert.equal(
    status(
      "<p>An official method of unlocking the bootloader is not available, but there may be some unofficial methods available.</p>",
    ),
    "conditional",
  );
  assert.equal(
    status(
      "<p>Check rooting status - you can only continue if it says Bootloader unlock allowed: Yes.</p>",
    ),
    "conditional",
  );
  assert.equal(
    status(
      "<h2>Unlocking the bootloader</h2><p>Enable OEM unlock in Developer options.</p>",
    ),
    undefined,
  );
  assert.equal(
    eosInstallUnlock(
      "<h2>Unlocking the bootloader</h2><p>Enable OEM unlock in Developer options.</p>",
      sourceUrl,
    ),
    null,
  );
});

test("/e/OS reads the Android version and explicit build kind from device pages", () => {
  assert.deepEqual(
    eosDeviceVersion(
      "<dt>Build versions</dt><dd><ul><li>A16 (community)</li></ul></dd>",
    ),
    { androidVersion: "16", buildKind: "unknown" },
  );
  assert.deepEqual(
    eosDeviceVersion(
      "<dt>Build versions</dt><dd><ul><li>A15 (official)</li></ul></dd>",
    ),
    { androidVersion: "15", buildKind: "official" },
  );
  assert.deepEqual(
    eosDeviceVersion(
      "<dt>Build versions</dt><dd><ul><li>A14 (community)</li><li>A16 (official)</li></ul></dd>",
    ),
    { androidVersion: "16", buildKind: "official" },
  );
  assert.deepEqual(
    eosDeviceVersion(
      "<dt>Build versions</dt><dd><ul><li>A15 (unofficial)</li></ul></dd>",
    ),
    { androidVersion: "15", buildKind: "unofficial" },
  );
  assert.equal(eosDeviceVersion("<p>no build versions</p>"), null);
});

test("/e/OS attaches each device page's version and build kind", () => {
  const page = `
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Fairphone</td>
  <td data-label=Name><a href=FP5/>Fairphone 5</a><span class=chip>FP5</span></td>
</tr>
<tr data-device-type=phone>
  <td class=brand data-label=Brand>Google</td>
  <td data-label=Name><a href=felix/>Pixel Fold</a><span class=chip>felix</span></td>
</tr>`;

  const records = parseEos(
    JSON.stringify({
      page,
      relock: [],
      unlock: [],
      versions: [
        { codename: "FP5", androidVersion: "15", buildKind: "official" },
        { codename: "felix", androidVersion: "16", buildKind: "unknown" },
      ],
    }),
  );

  const line = (codename: string) =>
    records.find((record) => record.codename === codename);
  assert.equal(line("FP5")?.androidVersion, "15");
  assert.equal(line("FP5")?.buildKind, "official");
  assert.equal(line("felix")?.androidVersion, "16");
  assert.equal(line("felix")?.buildKind, "unknown");
});

test("/e/OS frozen branch snapshots stay provenance only", () => {
  const raw = "build:\n  script:\n    - echo 'DEVICES: \"cheetah ocean\"'\n";
  assert.deepEqual(parseFrozenEos(raw), []);
});
