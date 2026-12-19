/**
 * OpenAPI 3.1 description of the unrom API.
 *
 * Component schemas are generated from `@unrom/contract` (JSON Schema 2020-12
 * via Zod), so a DTO cannot drift from its TypeScript type. The paths below
 * stay hand-written because an endpoint, its parameters and its prose are not
 * derivable from a response shape.
 */

import { componentSchemas } from "@unrom/contract";

import { REPO_URL } from "../repo.ts";

const errorSchema = {
  type: "object",
  required: ["error"],
  properties: {
    error: { type: "string" },
  },
};

const jsonResponse = (schema: unknown) => ({
  description: "Successful response.",
  content: { "application/json": { schema } },
});

const searchParameters = [
  {
    name: "q",
    in: "query",
    required: false,
    description: "Case-insensitive substring match on name or codename.",
    schema: { type: "string" },
  },
  {
    name: "vendor",
    in: "query",
    required: false,
    description: "Exact vendor id, e.g. `google`.",
    schema: { type: "string" },
  },
];

const deviceListParameters = [
  ...searchParameters,
  {
    name: "letter",
    in: "query",
    required: false,
    description:
      "Display-name initial: A-Z, `#` for names starting with a digit, or " +
      "`other` for non-Latin and punctuation names.",
    schema: { type: "string", pattern: "^(?:[A-Z#]|other)$" },
  },
  {
    name: "hasRoms",
    in: "query",
    required: false,
    description:
      "Only devices with (`true`) or without (`false`) at least one ROM " +
      "build, counting builds inherited from a covered variant.",
    schema: { type: "boolean" },
  },
  {
    name: "relock",
    in: "query",
    required: false,
    description:
      "Only devices with at least one mapping whose project documents this " +
      "bootloader-relock status. `unknown` matches documented unknowns, not " +
      "pairs nobody has written a statement for.",
    schema: {
      type: "string",
      enum: ["supported", "unsupported", "unknown"],
    },
  },
  {
    name: "hardened",
    in: "query",
    required: false,
    description:
      "Only devices whose ROM documents relocking, current security patches " +
      "and platform mitigations. Project statements, not verification.",
    schema: { type: "boolean" },
  },
  {
    name: "updated",
    in: "query",
    required: false,
    description:
      "Only devices with a build newer than this many days, counting any ROM.",
    schema: { type: "integer", minimum: 1, maximum: 3650 },
  },
  {
    name: "sort",
    in: "query",
    required: false,
    description:
      "`name` for alphabetical order, `coverage` to put devices with ROM " +
      "data first, or `roms` to order by how many ROMs a device supports. " +
      "Brand and letter pages default to `coverage`; pass `name` to force " +
      "alphabetical order.",
    schema: { type: "string", enum: ["name", "coverage", "roms"] },
  },
  {
    name: "limit",
    in: "query",
    required: false,
    description: "Page size, 1-200. Defaults to 100.",
    schema: { type: "integer", minimum: 1, maximum: 200 },
  },
  {
    name: "offset",
    in: "query",
    required: false,
    description: "Rows to skip. Defaults to 0.",
    schema: { type: "integer", minimum: 0 },
  },
  {
    name: "all",
    in: "query",
    required: false,
    description:
      "Return the full filtered list instead of a page. Intended for bulk " +
      "consumers such as sitemaps; cannot be combined with `limit`.",
    schema: { type: "boolean" },
  },
];

const badRequest = {
  description: "A query parameter is invalid.",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
    },
  },
};

const notFound = {
  description: "No entity matches the requested key.",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
    },
  },
};

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "unrom API",
    version: "1.10.0",
    summary: "Open database for device–ROM compatibility.",
    description:
      "Which custom Android ROMs support which devices. Every response is " +
      "the same JSON the web app renders, and the full dataset is available " +
      "as JSON or SQLite exports. Data is licensed ODbL-1.0; code is AGPL-3.0-only. " +
      "Android is a trademark of Google LLC. All other product names, logos, and " +
      "brands are property of their respective owners and are used for " +
      "identification purposes only. unrom is not affiliated with or endorsed by " +
      "any of them.",
    license: {
      name: "ODbL-1.0",
      url: "https://opendatacommons.org/licenses/odbl/1-0/",
    },
  },
  externalDocs: {
    description: "Source repository",
    url: REPO_URL,
  },
  servers: [{ url: "/", description: "This host" }],
  tags: [
    { name: "meta", description: "Health and dataset freshness." },
    { name: "devices", description: "Devices and their ROM support." },
    { name: "brands", description: "Device counts by vendor." },
    {
      name: "bootloader",
      description: "Vendor-level bootloader-unlock policies.",
    },
    { name: "roms", description: "ROMs and the devices they support." },
    { name: "registry", description: "Curated device name mappings." },
    { name: "data", description: "Flat mappings and bulk exports." },
  ],
  paths: {
    "/api": {
      get: {
        tags: ["meta"],
        summary: "List the available endpoints",
        operationId: "getApiIndex",
        responses: {
          200: jsonResponse({
            type: "object",
            required: ["name", "endpoints"],
            properties: {
              name: { type: "string" },
              endpoints: { type: "array", items: { type: "string" } },
            },
          }),
        },
      },
    },
    "/api/health": {
      get: {
        tags: ["meta"],
        summary: "Liveness probe",
        operationId: "getHealth",
        responses: {
          200: jsonResponse({
            type: "object",
            required: ["ok"],
            properties: { ok: { type: "boolean" } },
          }),
        },
      },
    },
    "/api/meta": {
      get: {
        tags: ["meta"],
        summary: "Dataset freshness",
        description:
          "`contentHash` changes whenever the baked dataset changes, so it " +
          "doubles as a cheap ETag for clients.",
        operationId: "getMeta",
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/Meta" }),
        },
      },
    },
    "/api/summary": {
      get: {
        tags: ["meta"],
        summary: "Dataset counts and top ROM-covered devices",
        operationId: "getSummary",
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/Summary" }),
        },
      },
    },
    "/api/devices": {
      get: {
        tags: ["devices"],
        summary: "Browse devices",
        description:
          "Returns devices matching the filters, paged with `limit`/`offset` " +
          "(100 by default). The `x-total-count` response header reports the " +
          "total. Pass `all=true` for the full filtered list.",
        operationId: "listDevices",
        parameters: deviceListParameters,
        responses: {
          200: {
            ...jsonResponse({
              type: "array",
              items: { $ref: "#/components/schemas/BrowseDevice" },
            }),
            headers: {
              "x-total-count": {
                description: "Total rows matching the filters, before paging.",
                schema: { type: "integer", minimum: 0 },
              },
            },
          },
        },
      },
    },
    "/api/devices/{vendor}/{codename}": {
      get: {
        tags: ["devices"],
        summary: "Get one device with its ROM support",
        operationId: "getDevice",
        parameters: [
          {
            name: "vendor",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
          {
            name: "codename",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/DeviceDetail" }),
          404: notFound,
        },
      },
    },
    "/api/brands": {
      get: {
        tags: ["brands"],
        summary: "List brands with device and ROM counts",
        operationId: "listBrands",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/BrandSummary" },
          }),
        },
      },
    },
    "/api/bootloader-policies": {
      get: {
        tags: ["bootloader"],
        summary: "List vendor-level bootloader-unlock policies",
        description:
          "Policies are vendor-level only. Carrier, region, variant and " +
          "firmware conditions can change the result for an individual device.",
        operationId: "listBootloaderPolicies",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/BootloaderPolicy" },
          }),
        },
      },
    },
    "/api/bootloader-policies/{vendor}": {
      get: {
        tags: ["bootloader"],
        summary: "Get one vendor's bootloader-unlock policy",
        operationId: "getBootloaderPolicy",
        parameters: [
          {
            name: "vendor",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({
            $ref: "#/components/schemas/BootloaderPolicy",
          }),
          404: notFound,
        },
      },
    },
    "/api/devices/letters": {
      get: {
        tags: ["devices"],
        summary: "Device counts by first letter",
        operationId: "listDeviceLetters",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/LetterSummary" },
          }),
        },
      },
    },
    "/api/search": {
      get: {
        tags: ["search"],
        summary: "Grouped search over devices, brands and ROMs",
        description:
          "Caps results (20 devices, 10 brands, 20 ROMs) and reports totals " +
          "for each group.",
        operationId: "search",
        parameters: [
          {
            name: "q",
            in: "query",
            required: false,
            description: "Search terms; every term must match.",
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({
            $ref: "#/components/schemas/SearchResponse",
          }),
        },
      },
    },
    "/api/builds/recent": {
      get: {
        tags: ["devices"],
        summary: "Newest builds across the catalogue",
        description:
          "One row per device, carrying the newest build date any project " +
          "reports for it, newest first. `limit` defaults to 6 (max 50).",
        operationId: "listRecentBuilds",
        parameters: [
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 50, default: 6 },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RecentBuild" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/devices/current-support": {
      get: {
        tags: ["devices"],
        summary: "Devices with the widest current support",
        description:
          "Ranked by distinct active projects that report a build for the " +
          "device in the last 90 days, so dormant ports do not count. " +
          "`limit` defaults to 6 (max 200); the filtered total is in " +
          "`x-total-count`. `relock` and `hardened` narrow which devices " +
          "qualify without changing how the ranking is counted.",
        operationId: "listCurrentSupportDevices",
        parameters: [
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 200, default: 6 },
          },
          {
            name: "offset",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 0 },
          },
          {
            name: "relock",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["supported"] },
          },
          {
            name: "hardened",
            in: "query",
            required: false,
            schema: { type: "boolean" },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/CurrentSupportDevice" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/devices/support-ranking": {
      get: {
        tags: ["devices"],
        summary: "Devices ordered by documented support",
        description:
          "Ordered by documented hardening, then builds in the last 30 " +
          "and 90 days, then documented relocking. Counts are distinct " +
          "active projects with a build in the last 90 days; a zero means " +
          "no current project documents that fact, not that it is absent. " +
          "`limit` defaults to 20 (max 200); the total is in " +
          "`x-total-count`.",
        operationId: "listSupportRankingDevices",
        parameters: [
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 200, default: 20 },
          },
          {
            name: "offset",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 0 },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/SupportRankingDevice" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/registry": {
      get: {
        tags: ["registry"],
        summary: "Browse curated name mappings",
        operationId: "listRegistry",
        parameters: [...searchParameters],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RegistryEntry" },
          }),
        },
      },
    },
    "/api/options": {
      get: {
        tags: ["devices"],
        summary: "Device–ROM options",
        description:
          "One row per device–ROM match, including builds inherited from a " +
          "sibling codename. The filters match the compatibility index; the " +
          "filtered total is in `x-total-count`.",
        operationId: "listOptions",
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "vendor", in: "query", schema: { type: "string" } },
          { name: "rom", in: "query", schema: { type: "string" } },
          { name: "hardened", in: "query", schema: { type: "boolean" } },
          {
            name: "relock",
            in: "query",
            schema: { type: "string", enum: ["supported"] },
          },
          {
            name: "updated",
            in: "query",
            description: "Only builds in the last N days.",
            schema: { type: "integer", minimum: 1, maximum: 3650 },
          },
          {
            name: "patch",
            in: "query",
            description: "Only builds whose patch level is in the last N days.",
            schema: { type: "integer", minimum: 1, maximum: 3650 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: ["build", "device", "rom"],
              default: "build",
            },
          },
          {
            name: "limit",
            in: "query",
            schema: {
              type: "integer",
              minimum: 1,
              maximum: 200,
              default: 50,
            },
          },
          {
            name: "offset",
            in: "query",
            schema: { type: "integer", minimum: 0 },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/DeviceOption" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/roms": {
      get: {
        tags: ["roms"],
        summary: "List ROMs",
        description: "Includes the devices each ROM supports.",
        operationId: "listRoms",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RomDetail" },
          }),
        },
      },
    },
    "/api/roms/summary": {
      get: {
        tags: ["roms"],
        summary: "List ROMs with device counts only",
        description:
          "Compact form of `/api/roms`: one row per ROM, without the device " +
          "lists. Sorted by device count, then name.",
        operationId: "listRomSummaries",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RomSummary" },
          }),
        },
      },
    },
    "/api/roms/{id}": {
      get: {
        tags: ["roms"],
        summary: "Get one ROM",
        operationId: "getRom",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/RomDetail" }),
          404: notFound,
        },
      },
    },
    "/api/data": {
      get: {
        tags: ["data"],
        summary: "Flat device–ROM mappings",
        description:
          "One row per (device, ROM) pair, with provenance for each edge.",
        operationId: "listMappings",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/Mapping" },
          }),
        },
      },
    },
    "/api/export/json": {
      get: {
        tags: ["data"],
        summary: "Download the full dataset as JSON",
        operationId: "exportJson",
        responses: {
          200: {
            description: "Dataset attachment.",
            content: {
              "application/json": { schema: { type: "object" } },
            },
          },
        },
      },
    },
    "/api/export/sqlite": {
      get: {
        tags: ["data"],
        summary: "Download the full dataset as SQLite",
        operationId: "exportSqlite",
        responses: {
          200: {
            description: "SQLite database attachment.",
            content: {
              "application/vnd.sqlite3": {
                schema: { type: "string", format: "binary" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Error: errorSchema,
      ...componentSchemas,
    },
  },
};
