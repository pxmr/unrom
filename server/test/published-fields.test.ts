import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import { DATA_DIR } from "../src/paths.ts";
import {
  COMPLETE_FIELDS,
  EXPECTED_FIELDS,
  sources,
} from "../src/sources/registry.ts";
import type { PublishedFact } from "../src/sources/registry.ts";

const LABEL: Record<PublishedFact, string> = {
  buildDate: "build date",
  securityPatch: "security patch level",
  buildKind: "official/unofficial statement",
  lifecycle: "device lifecycle statement",
  relock: "relock statement",
};

/** `buildKind` is a tri-state, so its presence is a known value, not truthiness. */
function hasFact(
  record: {
    buildDate: string | null;
    securityPatch: string | null;
    buildKind: "official" | "unofficial" | "unknown";
    lifecycle: object | null;
    relock: object | null;
  },
  fact: PublishedFact,
): boolean {
  return fact === "buildKind"
    ? record.buildKind !== "unknown"
    : Boolean(record[fact]);
}

// A source can keep fetching fine while the field the parser keys on moves or
// disappears. That would turn a fact into `null` across the dataset without a
// single test failing, so the snapshot is checked against what it is known to
// carry.
test("every declared fact still parses from its snapshot", async () => {
  for (const [file, facts] of Object.entries(EXPECTED_FIELDS)) {
    const source = sources.find((entry) => entry.file === file);
    assert.ok(source, `${file} declares expected facts but no source reads it`);

    const raw = await readFile(join(DATA_DIR, file), "utf8");
    const records = source.parse(raw);
    assert.ok(records.length > 0, `${file}: parsed no records`);

    for (const fact of Object.keys(facts) as PublishedFact[]) {
      if (!facts[fact]) continue;
      const found = records.filter((record) => hasFact(record, fact)).length;
      assert.ok(
        found > 0,
        `${file}: no ${LABEL[fact]} parsed from ${records.length} record(s); the upstream shape or wording changed. If the source stopped publishing it, remove it from EXPECTED_FIELDS in sources/registry.ts.`,
      );
    }
  }
});

// A source that publishes a fact for every build has to keep doing so. A
// partial fetch or parser failure on one record would otherwise still pass the
// "at least one" check above and publish an incomplete row silently.
test("every complete fact is present on every built record", async () => {
  for (const [file, facts] of Object.entries(COMPLETE_FIELDS)) {
    const source = sources.find((entry) => entry.file === file);
    assert.ok(source, `${file} declares complete facts but no source reads it`);

    const raw = await readFile(join(DATA_DIR, file), "utf8");
    const records = source.parse(raw);
    const built = records.filter((record) => record.hasBuild);
    assert.ok(built.length > 0, `${file}: parsed no built records`);

    for (const fact of facts) {
      const missing = built
        .filter((record) => !hasFact(record, fact))
        .map((record) => record.codename)
        .sort();
      assert.deepEqual(
        missing,
        [],
        `${file}: built record(s) missing ${LABEL[fact]}: ${missing.join(", ")}`,
      );
    }
  }
});
