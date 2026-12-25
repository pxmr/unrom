import { expect, test } from "@playwright/test";
import {
  bootloaderPolicySchema,
  brandSummarySchema,
  browseDeviceSchema,
  currentSupportDeviceSchema,
  deviceBootloaderUnlockRecordSchema,
  deviceDetailSchema,
  deviceOptionSchema,
  deviceVariantSchema,
  letterSummarySchema,
  mappingSchema,
  metaSchema,
  recentBuildSchema,
  registryEntrySchema,
  romDetailSchema,
  romSummarySchema,
  searchResponseSchema,
  summarySchema,
  supportRankingDeviceSchema,
  vendorSupportRecordSchema,
} from "@unrom/contract";
import type { ZodType } from "zod";

// Every response below is parsed with the same schema that generates its
// TypeScript type and OpenAPI entry. A field renamed in the query layer, or a
// shape that drifts from the contract, fails here instead of at a consumer.
async function expectShape(
  request: import("@playwright/test").APIRequestContext,
  path: string,
  schema: ZodType,
): Promise<void> {
  const response = await request.get(path);
  expect(response.ok(), path).toBe(true);
  const result = schema.safeParse(await response.json());
  expect(
    result.success,
    `${path}: ${result.success ? "" : JSON.stringify(result.error.issues.slice(0, 5))}`,
  ).toBe(true);
}

const ENDPOINTS: Array<[string, ZodType]> = [
  ["/api/meta", metaSchema],
  ["/api/summary", summarySchema],
  ["/api/devices?limit=5", browseDeviceSchema.array()],
  ["/api/devices/letters", letterSummarySchema.array()],
  ["/api/devices/current-support?limit=5", currentSupportDeviceSchema.array()],
  ["/api/devices/support-ranking?limit=5", supportRankingDeviceSchema.array()],
  ["/api/devices/xiaomi/sweet", deviceDetailSchema],
  ["/api/builds/recent?limit=5", recentBuildSchema.array()],
  ["/api/brands", brandSummarySchema.array()],
  ["/api/bootloader-policies", bootloaderPolicySchema.array()],
  ["/api/bootloader-policies/fairphone", bootloaderPolicySchema],
  ["/api/search?q=pixel", searchResponseSchema],
  ["/api/options?limit=5", deviceOptionSchema.array()],
  ["/api/registry?q=pixel", registryEntrySchema.array()],
  ["/api/roms/summary", romSummarySchema.array()],
  ["/api/roms/pixelos", romDetailSchema],
];

test("API responses match the contract", async ({ request }) => {
  for (const [path, schema] of ENDPOINTS) {
    await expectShape(request, path, schema);
  }
});

test("the JSON export matches the contract", async ({ request }) => {
  type Export = {
    meta: unknown;
    devices: unknown;
    vendorSupport: unknown;
    bootloaderPolicies: unknown;
    bootloaderUnlocks: unknown;
    registry: unknown;
    roms: unknown;
    mappings: unknown;
    variants: unknown;
  };
  const response = await request.get("/api/export/json");
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as Export;

  const checks: Array<[string, unknown, ZodType]> = [
    ["meta", body.meta, metaSchema],
    ["devices", body.devices, browseDeviceSchema.array()],
    ["vendorSupport", body.vendorSupport, vendorSupportRecordSchema.array()],
    [
      "bootloaderPolicies",
      body.bootloaderPolicies,
      bootloaderPolicySchema.array(),
    ],
    [
      "bootloaderUnlocks",
      body.bootloaderUnlocks,
      deviceBootloaderUnlockRecordSchema.array(),
    ],
    ["registry", body.registry, registryEntrySchema.array()],
    ["roms", body.roms, romDetailSchema.array()],
    ["mappings", body.mappings, mappingSchema.array()],
    ["variants", body.variants, deviceVariantSchema.array()],
  ];

  for (const [name, value, schema] of checks) {
    const result = schema.safeParse(value);
    expect(
      result.success,
      `export.${name}: ${result.success ? "" : JSON.stringify(result.error.issues.slice(0, 5))}`,
    ).toBe(true);
  }
});
