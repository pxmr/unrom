import assert from "node:assert/strict";
import { test } from "node:test";

import { parseEos, parseEosHtml, parseFrozenEos } from "../src/sources/eos.ts";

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

test("/e/OS frozen branch snapshots stay provenance only", () => {
  const raw = "build:\n  script:\n    - echo 'DEVICES: \"cheetah ocean\"'\n";
  assert.deepEqual(parseFrozenEos(raw), []);
});
