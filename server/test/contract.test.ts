import assert from "node:assert/strict";
import { test } from "node:test";

import {
  componentSchemas,
  deviceDetailSchema,
  metaSchema,
  romDetailSchema,
} from "@unrom/contract";

import { openapi } from "../src/api/openapi.ts";

const meta = { generatedAt: "2026-12-05T00:00:00.000Z", contentHash: "abc" };

test("the contract rejects a field the type does not declare", () => {
  assert.equal(metaSchema.safeParse(meta).success, true);
  assert.equal(
    metaSchema.safeParse({ ...meta, unexpected: true }).success,
    false,
  );
});

test("an extended schema keeps the frozen shape", () => {
  // `RomDetail` extends `RomSummary`; the extension must inherit strictness.
  const summary = {
    id: "pixelos",
    name: "PixelOS",
    status: "active",
    deviceCount: 1,
    tagline: null,
    sourceUrl: null,
    rosterUpdatedAt: null,
    rosterUrl: null,
    devices: [],
    build: null,
    sourceHealth: [],
  };
  assert.equal(romDetailSchema.safeParse(summary).success, true);
  assert.equal(
    romDetailSchema.safeParse({ ...summary, extra: 1 }).success,
    false,
  );
});

test("a nullable field is required, not optional", () => {
  const { vendorSupport: _omitted, ...device } = {
    vendor: "google",
    vendorName: "Google",
    codename: "cheetah",
    name: "Pixel 7 Pro",
    names: ["Pixel 7 Pro"],
    aliases: [],
    group: ["cheetah"],
    roms: [],
    vendorSupport: null,
    confidence: null,
    sources: [],
  };
  assert.equal(deviceDetailSchema.safeParse(device).success, false);
});

test("OpenAPI components come from the contract schemas", () => {
  const schemas = openapi.components.schemas as Record<string, unknown>;
  assert.deepEqual(schemas.Meta, componentSchemas.Meta);
  assert.deepEqual(schemas.DeviceOption, componentSchemas.DeviceOption);
  assert.equal("$schema" in (schemas.Meta as object), false);
  for (const name of Object.keys(componentSchemas)) {
    assert.ok(name in schemas, `${name} is missing from the OpenAPI document`);
  }
});
