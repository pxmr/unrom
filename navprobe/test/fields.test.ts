import assert from "node:assert/strict";
import { test } from "node:test";

import { FIELDS } from "../registry.ts";
import type { Env } from "../types.ts";

const env: Env = {
  kind: "push",
  elapsed: 42.6,
  location: {
    pathname: "/docs/getting-started",
    search: "?q=pixel",
    hostname: "example.com",
  },
  document: { title: "Getting started", referrer: "https://example.com/" },
  screen: { width: 390, height: 844 },
  navigator: { language: "en-GB" },
  tab: "tab-id",
  visit: "visit-id",
};

test("path and query stay separate", () => {
  assert.equal(FIELDS.path.collect(env), "/docs/getting-started");
  assert.equal(FIELDS.query.collect(env), "?q=pixel");
});

test("an absent query is omitted rather than empty", () => {
  const bare: Env = { ...env, location: { ...env.location, search: "" } };
  assert.equal(FIELDS.query.collect(bare), undefined);
});

test("document facts are reported as the browser has them", () => {
  assert.equal(FIELDS.title.collect(env), "Getting started");
  assert.equal(FIELDS.referrer.collect(env), "https://example.com/");
  assert.equal(FIELDS.language.collect(env), "en-GB");
});

test("empty title and referrer are omitted", () => {
  const blank: Env = {
    ...env,
    document: { title: "", referrer: "" },
  };
  assert.equal(FIELDS.title.collect(blank), undefined);
  assert.equal(FIELDS.referrer.collect(blank), undefined);
});

test("screen is a single dimension string", () => {
  assert.equal(FIELDS.screen.collect(env), "390x844");
});

test("navigation kind and elapsed time pass through", () => {
  assert.equal(FIELDS.nav.collect(env), "push");
  assert.equal(FIELDS.elapsed.collect(env), 43);
});

test("ids are reported only when the build resolved them", () => {
  assert.equal(FIELDS.tab.collect(env), "tab-id");
  assert.equal(FIELDS.visit.collect(env), "visit-id");
  assert.equal(FIELDS.tab.collect({ ...env, tab: undefined }), undefined);
  assert.equal(FIELDS.visit.collect({ ...env, visit: undefined }), undefined);
});

test("every field is well formed and registered under its own key", () => {
  const keys = new Set<string>();
  for (const [name, field] of Object.entries(FIELDS)) {
    assert.equal(field.key, name);
    assert.ok(["none", "storage", "persistent"].includes(field.privacy));
    assert.ok(field.bytes > 0);
    assert.equal(typeof field.collect, "function");
    assert.ok(!keys.has(field.key), `duplicate key ${field.key}`);
    keys.add(field.key);
  }
});

test("only ids touch device storage", () => {
  for (const [name, field] of Object.entries(FIELDS)) {
    const expected = name === "tab" || name === "visit" ? "storage" : "none";
    assert.equal(field.privacy, expected, name);
  }
});
