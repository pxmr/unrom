import assert from "node:assert/strict";
import { test } from "node:test";

import { parseHalogenOS } from "../src/sources/halogenos.ts";

test("Halogen OS parses the server-rendered device cards", () => {
  const card = (
    route: string,
    model: string,
    codename: string,
    date: string,
  ) => `
<li><a href="/devices/${route}" class="block">
  <span aria-hidden="true" class="absolute"></span>
  <div class="relative">
    <span class="block text-[1.05rem]">${model}</span><span class="block">${codename}</span>
    <dl><dt>Newest build</dt><dd>${date}</dd><dt>Builds</dt><dd>7</dd></dl>
  </div>
</a></li>`;

  const records = parseHalogenOS(
    `<ul>${card("pong", "Nothing Phone (2)", "Pong", "2026-12-21")}${card(
      "spacewar",
      "Nothing Phone (1) &amp; co",
      "Spacewar",
      "2026-12-20",
    )}</ul>`,
  );

  assert.deepEqual(
    records.map((record) => record.codename),
    ["Pong", "Spacewar"],
  );
  assert.equal(records[0]?.name, "Nothing Phone (2)");
  assert.equal(records[0]?.buildDate, "2026-12-21");
  assert.equal(records[0]?.hasBuild, true);
  assert.equal(records[0]?.referenceUrl, "https://halogenos.org/devices/pong");
  assert.equal(records[1]?.name, "Nothing Phone (1) & co");
});
