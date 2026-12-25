import assert from "node:assert/strict";
import { test } from "node:test";

import { snapshotProblem } from "../src/ingest/snapshot.ts";

test("an empty fetch is rejected", () => {
  assert.equal(snapshotProblem("lineageos.json", ""), "empty response");
  assert.equal(snapshotProblem("lineageos.json", " \n\t"), "empty response");
});

test("a roster that parses to no records is rejected", () => {
  // Evolution X returned this instead of failing when GitHub listed nothing.
  assert.equal(
    snapshotProblem("evolutionx.json", "[]"),
    "parsed to no records",
  );
});

test("an unregistered snapshot is rejected", () => {
  assert.equal(
    snapshotProblem("never-registered.json", "[]"),
    "no normalizer for never-registered.json",
  );
});

test("a snapshot the normalizer cannot read is rejected", () => {
  const problem = snapshotProblem("evolutionx.json", "not json");
  assert.match(problem ?? "", /^does not parse: /);
});

test("a readable snapshot is accepted", () => {
  const raw = JSON.stringify([
    { codename: "zorn", name: "Poco F7 Pro", brand: "Poco", active: true },
  ]);
  assert.equal(snapshotProblem("sakura.json", raw), null);
});

test("the Play catalogue is validated by its own parser", () => {
  const header = "Retail Branding,Marketing Name,Device,Model\n";
  assert.equal(
    snapshotProblem(
      "play-devices.csv",
      header + "Google,Pixel 7,cheetah,GE2AE\n",
    ),
    null,
  );
  assert.equal(
    snapshotProblem("play-devices.csv", header),
    "parsed to no records",
  );
});

test("a snapshot missing a complete field is rejected", () => {
  // `lineageos.json` publishes date and patch for every built record. A build
  // entry without them is partial data and must not overwrite the snapshot.
  const partial = JSON.stringify({
    documents: ["codename: otter\nname: 'SHIFTphone 8.0'\nvendor: SHIFT\n"],
    builds: [{ codename: "otter" }],
  });
  assert.match(
    snapshotProblem("lineageos.json", partial) ?? "",
    /^missing (buildDate|securityPatch) on built record\(s\): otter$/,
  );
});
