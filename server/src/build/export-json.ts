import { writeFile } from "node:fs/promises";

import {
  bootloaderPolicySchema,
  browseDeviceSchema,
  deviceBootloaderUnlockRecordSchema,
  deviceVariantSchema,
  mappingSchema,
  metaSchema,
  registryEntrySchema,
  romDetailSchema,
  vendorSupportRecordSchema,
} from "@unrom/contract";

import { createApi } from "../data/queries.ts";
import { DB_PATH, JSON_PATH } from "../paths.ts";

const api = createApi(DB_PATH);

// Validate the export against the contract before writing it. A response field
// that is missing, mistyped or newly added fails the build here rather than
// silently reaching a consumer through the bulk download.
const payload = {
  meta: metaSchema.parse(api.getMeta()),
  devices: browseDeviceSchema.array().parse(api.listDevices()),
  vendorSupport: vendorSupportRecordSchema
    .array()
    .parse(api.listVendorSupport()),
  bootloaderPolicies: bootloaderPolicySchema
    .array()
    .parse(api.listBootloaderPolicies()),
  bootloaderUnlocks: deviceBootloaderUnlockRecordSchema
    .array()
    .parse(api.listBootloaderUnlocks()),
  registry: registryEntrySchema.array().parse(api.listRegistry()),
  roms: romDetailSchema.array().parse(api.listRoms()),
  mappings: mappingSchema.array().parse(api.listMappings()),
  variants: deviceVariantSchema.array().parse(api.listVariants()),
};

api.close();

await writeFile(JSON_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");

console.log(
  `Exported ${JSON_PATH}\n  ${payload.devices.length} device(s), ${payload.registry.length} registry entr(ies), ` +
    `${payload.roms.length} ROM(s), ${payload.mappings.length} mapping(s), ` +
    `${payload.vendorSupport.length} vendor support date(s), ` +
    `${payload.bootloaderPolicies.length} bootloader policy(ies), ` +
    `${payload.bootloaderUnlocks.length} device bootloader statement(s)`,
);
