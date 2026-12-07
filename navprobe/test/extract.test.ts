import assert from "node:assert/strict";
import { test } from "node:test";

import { extract } from "../extract.ts";
import { FIELDS } from "../registry.ts";
import type { Env } from "../types.ts";

const env: Env = {
  kind: "push",
  elapsed: 42.6,
  location: {
    pathname: "/docs/getting-started",
    search: "?q=probe",
    hostname: "example.com",
  },
  document: { title: "Getting started", referrer: "https://example.com/" },
  screen: { width: 390, height: 844 },
  navigator: { language: "en-GB" },
};

test("extraction emits only the selected fields", () => {
  const payload = extract([FIELDS.path, FIELDS.nav], env);
  assert.deepEqual(payload, {
    v: 1,
    path: "/docs/getting-started",
    nav: "push",
  });
});

test("absent facts are omitted, not sent empty", () => {
  const payload = extract([FIELDS.visit, FIELDS.tab], env);
  assert.deepEqual(payload, { v: 1 });
});

test("field order is stable and the schema version leads", () => {
  const payload = extract([FIELDS.title, FIELDS.path], env);
  assert.deepEqual(Object.keys(payload), ["v", "title", "path"]);
});

test("an empty selection still reports that a view happened", () => {
  assert.deepEqual(extract([], env), { v: 1 });
});
