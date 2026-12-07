import assert from "node:assert/strict";
import { test } from "node:test";

import { FIELDS } from "../registry.ts";
import { resolveSelection } from "../selection.ts";
import type { Field } from "../types.ts";

const field = (key: string, deps?: string[]): Field => ({
  key,
  privacy: "none",
  bytes: 1,
  deps,
  collect: () => key,
});

test("selection keeps the requested order and rejects unknown fields", () => {
  assert.deepEqual(resolveSelection(["title", "path"], FIELDS), [
    "title",
    "path",
  ]);
  assert.throws(
    () => resolveSelection(["nope"], FIELDS),
    /Unknown field: nope/,
  );
});

test("duplicates collapse to one field", () => {
  assert.deepEqual(resolveSelection(["path", "path"], FIELDS), ["path"]);
});

test("a dependency is added before the field that needs it", () => {
  const registry = {
    parent: field("parent", ["child"]),
    child: field("child"),
  };
  assert.deepEqual(resolveSelection(["parent"], registry), ["child", "parent"]);
  assert.deepEqual(resolveSelection(["child", "parent"], registry), [
    "child",
    "parent",
  ]);
});

test("a missing dependency is an error, not a silent omission", () => {
  const registry = { parent: field("parent", ["absent"]) };
  assert.throws(() => resolveSelection(["parent"], registry), /Unknown field/);
});

test("the default selection is valid", () => {
  const selected = resolveSelection(
    [
      "path",
      "query",
      "title",
      "referrer",
      "screen",
      "language",
      "nav",
      "elapsed",
      "tab",
      "visit",
    ],
    FIELDS,
  );
  assert.equal(selected.length, 10);
});
