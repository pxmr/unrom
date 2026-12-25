import { createHash } from "node:crypto";

import type { Mapping } from "@unrom/contract";

import {
  androidVersionFromName,
  androidVersionFromSdk,
  normalizeBuildKind,
} from "../sources/adapter.ts";
import { parseHalogenOS } from "../sources/halogenos.ts";
import { parseIodeHtml } from "../sources/iode.ts";
import { parseLineageOSMicroG } from "../sources/lineageos-microg.ts";
import { fetchWithTimeout, mapLimit } from "../ingest/fetch/util.ts";
import type { AccuracySample } from "./accuracy.ts";

export type LiveStatus =
  "match" | "mismatch" | "unverified" | "reviewed" | "error";

export interface LiveCheck {
  field: string;
  key: string;
  sourceUrl: string | null;
  status: LiveStatus;
  detail: string;
}

export interface LiveReport {
  enabled: true;
  checkedAt: string;
  summary: {
    total: number;
    match: number;
    mismatch: number;
    unverified: number;
    reviewed: number;
    error: number;
  };
  checks: LiveCheck[];
}

export interface AccuracyReviewEntry {
  claimHash: string;
  status: "accepted";
  reviewedAt: string;
  note: string;
}

export interface AccuracyReviews {
  reviewedAt: string;
  entries: Record<string, AccuracyReviewEntry>;
}

export function accuracyReviewKey(sample: AccuracySample): string {
  return `${sample.field}|${sample.key}|${sample.sourceUrl ?? ""}`;
}

export function accuracyClaimHash(claim: Record<string, unknown>): string {
  return createHash("sha256")
    .update(JSON.stringify(claim))
    .digest("hex")
    .slice(0, 16);
}

class UnverifiedError extends Error {}

interface LiveFacts {
  date: string | null;
  securityPatch: string | null;
  androidVersion: string | null;
  buildKind: string | null;
  supported: {
    date: boolean;
    securityPatch: boolean;
    androidVersion: boolean;
    buildKind: boolean;
  };
}

function isoDateFromUnix(value: unknown): string | null {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return new Date(seconds > 1e12 ? seconds : seconds * 1000)
    .toISOString()
    .slice(0, 10);
}

function githubBlobToRaw(value: string | null): string | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.hostname.toLowerCase() !== "github.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 5 || parts[2] !== "blob") return null;
  const [owner, repo, , branch, ...path] = parts;
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path.join("/")}`;
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetchWithTimeout(url, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`${url}: ${response.status} ${response.statusText}`);
  }
  return await response.json();
}

async function fetchText(url: string): Promise<string> {
  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new Error(`${url}: ${response.status} ${response.statusText}`);
  }
  return await response.text();
}

async function liveLineageos(codename: string): Promise<LiveFacts> {
  const groups = (await fetchJson(
    `https://download.lineageos.org/api/v2/devices/${encodeURIComponent(codename)}/builds`,
  )) as Array<{
    date?: unknown;
    datetime?: unknown;
    files?: Array<{
      date?: unknown;
      datetime?: unknown;
      os_patch_level?: unknown;
      os_sdk_level?: unknown;
    }>;
  }>;
  if (!Array.isArray(groups) || groups.length === 0) {
    return {
      date: null,
      securityPatch: null,
      androidVersion: null,
      buildKind: null,
      supported: {
        date: false,
        securityPatch: false,
        androidVersion: false,
        buildKind: false,
      },
    };
  }
  const newestGroup = groups.reduce((best, group) =>
    (Number(group.datetime) || 0) > (Number(best.datetime) || 0) ? group : best,
  );
  const files = Array.isArray(newestGroup.files) ? newestGroup.files : [];
  const file = [...files].sort(
    (a, b) => (Number(b.datetime) || 0) - (Number(a.datetime) || 0),
  )[0];
  const date = String(file?.date ?? newestGroup.date ?? "") || null;
  const patch = String(file?.os_patch_level ?? "") || null;
  return {
    date,
    securityPatch: patch,
    androidVersion: androidVersionFromSdk(file?.os_sdk_level),
    buildKind: null,
    supported: {
      date: true,
      securityPatch: true,
      androidVersion: true,
      buildKind: false,
    },
  };
}

async function liveLunaris(referenceUrl: string | null): Promise<LiveFacts> {
  const raw = githubBlobToRaw(referenceUrl);
  if (!raw) throw new Error("missing Lunaris source file URL");
  const data = (await fetchJson(raw)) as {
    response?: Array<{
      timestamp?: unknown;
      os_patch_level?: unknown;
      os_sdk_level?: unknown;
      buildtype?: unknown;
    }>;
  };
  const build = data.response?.[0];
  if (!build) throw new Error("no build in Lunaris source file");
  return {
    date: isoDateFromUnix(build.timestamp),
    securityPatch: build.os_patch_level ? String(build.os_patch_level) : null,
    androidVersion: androidVersionFromSdk(build.os_sdk_level),
    buildKind: normalizeBuildKind(build.buildtype),
    supported: {
      date: true,
      securityPatch: true,
      androidVersion: true,
      buildKind: true,
    },
  };
}

async function liveBaikalos(referenceUrl: string | null): Promise<LiveFacts> {
  const raw = githubBlobToRaw(referenceUrl);
  if (!raw) throw new Error("missing BaikalOS source file URL");
  const data = (await fetchJson(raw)) as {
    response?: Array<{
      timestamp?: unknown;
      buildtype?: unknown;
    }>;
  };
  const builds = Array.isArray(data.response) ? data.response : [];
  if (builds.length === 0) throw new Error("no build in BaikalOS source file");
  const newest = builds.reduce((best, build) =>
    (Number(build.timestamp) || 0) > (Number(best.timestamp) || 0)
      ? build
      : best,
  );
  return {
    date: isoDateFromUnix(newest.timestamp),
    securityPatch: null,
    androidVersion: null,
    buildKind: normalizeBuildKind(newest.buildtype),
    supported: {
      date: true,
      securityPatch: false,
      androidVersion: false,
      buildKind: true,
    },
  };
}

async function liveHalogen(codename: string): Promise<LiveFacts> {
  const page = await fetchText("https://halogenos.org/devices");
  const record = parseHalogenOS(page).find(
    (entry) => entry.codename.toLowerCase() === codename.toLowerCase(),
  );
  if (!record) throw new Error(`device ${codename} is not on the live page`);
  return {
    date: record.buildDate,
    securityPatch: null,
    androidVersion: null,
    buildKind: null,
    supported: {
      date: true,
      securityPatch: false,
      androidVersion: false,
      buildKind: false,
    },
  };
}

const alphadroidCenter = {
  value: null as Promise<
    Array<{
      name?: unknown;
      data?: { response?: Array<Record<string, unknown>> };
    }>
  > | null,
};

async function liveAlphadroid(codename: string): Promise<LiveFacts> {
  if (!alphadroidCenter.value) {
    alphadroidCenter.value = fetchJson(
      "https://alphadroid.org/data/devices.json",
    ).then(
      (data) =>
        (data as { devices?: Array<Record<string, unknown>> }).devices ?? [],
    );
  }
  const devices = await alphadroidCenter.value;
  const device = devices.find(
    (entry) =>
      typeof entry.name === "string" &&
      entry.name.replace(/\.json$/i, "").toLowerCase() ===
        codename.toLowerCase(),
  );
  const builds = Array.isArray(device?.data?.response)
    ? device.data.response
    : [];
  if (builds.length === 0)
    throw new UnverifiedError(`no live AlphaDroid build for ${codename}`);
  const newest = builds.reduce((best, build) =>
    (Number(build.timestamp) || 0) > (Number(best.timestamp) || 0)
      ? build
      : best,
  );
  return {
    date: isoDateFromUnix(newest.timestamp),
    securityPatch: newest.os_patch_level ? String(newest.os_patch_level) : null,
    androidVersion: androidVersionFromSdk(newest.os_sdk_level),
    buildKind: normalizeBuildKind(newest.buildtype),
    supported: {
      date: true,
      securityPatch: true,
      androidVersion: true,
      buildKind: true,
    },
  };
}

function tableCell(html: string, label: string): string | null {
  const index = html.indexOf(label);
  if (index === -1) return null;
  const match = html.slice(index).match(/<\/th>\s*<td[^>]*>([^<]+)<\/td>/);
  return match?.[1]?.trim() || null;
}

const derpfestCenter: { value: Promise<unknown> | null } = { value: null };

async function liveDerpfest(codename: string): Promise<LiveFacts> {
  if (!derpfestCenter.value) {
    derpfestCenter.value = fetchJson("https://derpfest.org/devices-index.json");
  }
  const index = (await derpfestCenter.value) as {
    devices?: Array<{
      codename?: unknown;
      latest?: {
        datetime?: unknown;
        romtype?: unknown;
        version?: unknown;
      } | null;
    }>;
  };
  const device = (Array.isArray(index.devices) ? index.devices : []).find(
    (entry) =>
      typeof entry.codename === "string" &&
      entry.codename.toLowerCase() === codename.toLowerCase(),
  );
  const latest = device?.latest;
  if (!latest) throw new Error(`no live DerpFest build for ${codename}`);
  return {
    date: isoDateFromUnix(latest.datetime),
    securityPatch: null,
    androidVersion: androidVersionFromName(latest.version),
    buildKind: normalizeBuildKind(latest.romtype),
    supported: {
      date: true,
      securityPatch: false,
      androidVersion: true,
      buildKind: true,
    },
  };
}

const pixelExperienceCenter: { value: Promise<unknown> | null } = {
  value: null,
};

async function livePixelExperience(codename: string): Promise<LiveFacts> {
  if (!pixelExperienceCenter.value) {
    pixelExperienceCenter.value = fetchJson(
      "https://raw.githubusercontent.com/PixelExperience/official_devices/master/devices.json",
    );
  }
  const devices = (await pixelExperienceCenter.value) as Array<{
    codename?: unknown;
    supported_versions?: Array<{ version_code?: unknown }>;
  }>;
  const device = (Array.isArray(devices) ? devices : []).find(
    (entry) =>
      typeof entry.codename === "string" &&
      entry.codename.toLowerCase() === codename.toLowerCase(),
  );
  if (!device)
    throw new UnverifiedError(`no live PixelExperience device for ${codename}`);
  const latest = (device.supported_versions ?? [])
    .map((version) => androidVersionFromName(version.version_code))
    .filter((version): version is string => version !== null)
    .sort((a, b) => Number(b) - Number(a))[0];
  return {
    date: null,
    securityPatch: null,
    androidVersion: latest ?? null,
    buildKind: null,
    supported: {
      date: false,
      securityPatch: false,
      androidVersion: true,
      buildKind: false,
    },
  };
}

const microgCenter: { value: Promise<string> | null } = { value: null };

async function liveMicrog(codename: string): Promise<LiveFacts> {
  if (!microgCenter.value) {
    microgCenter.value = fetchText("https://download.lineage.microg.org/");
  }
  const records = parseLineageOSMicroG(await microgCenter.value);
  const record = records.find(
    (entry) => entry.codename.toLowerCase() === codename.toLowerCase(),
  );
  if (!record)
    throw new Error(`no live LineageOS for microG build for ${codename}`);
  return {
    date: record.buildDate,
    securityPatch: null,
    androidVersion: null,
    buildKind: null,
    supported: {
      date: true,
      securityPatch: false,
      androidVersion: false,
      buildKind: false,
    },
  };
}

async function liveCrdroid(
  codename: string,
  referenceUrl: string | null,
  androidVersion: string | null,
): Promise<LiveFacts> {
  if (!referenceUrl) throw new Error("missing crDroid device page URL");
  const html = await fetchText(referenceUrl);
  const date = tableCell(html, "Build date");
  const android = tableCell(html, "bxl-android");
  if (!date && !android) {
    throw new Error(`no build metadata on crDroid page for ${codename}`);
  }
  let securityPatch: string | null = null;
  let patchSupported = false;
  const branch = androidVersion ? `${androidVersion}.0` : null;
  if (branch) {
    const candidates = [
      codename,
      codename.toLowerCase(),
      codename.toUpperCase(),
    ];
    for (const candidate of new Set(candidates)) {
      try {
        const raw = (await fetchJson(
          `https://raw.githubusercontent.com/crdroidandroid/android_vendor_crDroidOTA/${encodeURIComponent(branch)}/${encodeURIComponent(candidate)}.json`,
        )) as { response?: Array<{ os_patch_level?: unknown }> };
        const latest = raw.response?.[0];
        if (latest?.os_patch_level) {
          securityPatch = String(latest.os_patch_level);
          patchSupported = true;
          break;
        }
      } catch {
        // try the next spelling of the codename
      }
    }
  }
  return {
    date,
    securityPatch,
    androidVersion: android,
    buildKind: null,
    supported: {
      date: true,
      securityPatch: patchSupported,
      androidVersion: true,
      buildKind: false,
    },
  };
}

async function livePixelAge(codename: string): Promise<LiveFacts> {
  const raw = (await fetchJson(
    `https://raw.githubusercontent.com/ProjectPixelage/pixelage_ota/HEAD/devices/${encodeURIComponent(codename)}.json`,
  )) as {
    response?: Array<{
      datetime?: unknown;
      romtype?: unknown;
      filename?: unknown;
    }>;
  };
  const builds = Array.isArray(raw.response) ? raw.response : [];
  if (builds.length === 0)
    throw new Error(`no live Project PixelAge build for ${codename}`);
  const newest = builds.reduce((best, build) =>
    (Number(build.datetime) || 0) > (Number(best.datetime) || 0) ? build : best,
  );
  const filename = typeof newest.filename === "string" ? newest.filename : "";
  const androidVersion = androidVersionFromName(
    filename.match(
      /^ProjectPixelage-v\d+(?:\.\d+)*-[^-]+-(\d{1,2})\.\d+-/,
    )?.[1],
  );
  return {
    date: isoDateFromUnix(newest.datetime),
    securityPatch: null,
    androidVersion,
    buildKind: normalizeBuildKind(newest.romtype),
    supported: {
      date: true,
      securityPatch: false,
      androidVersion: true,
      buildKind: true,
    },
  };
}

const LIFECYCLE_CHECKS: Record<
  string,
  {
    field: string;
    kind:
      | "active"
      | "all-deprecated"
      | "deprecated"
      | "discontinued"
      | "status"
      | "status-in-list";
  }
> = {
  afterlifeos: { field: "status", kind: "status" },
  awakenos: { field: "active", kind: "active" },
  axionaosp: { field: "status", kind: "status" },
  catalystos: { field: "active", kind: "active" },
  clover: { field: "status", kind: "status" },
  droidxui: { field: "active", kind: "active" },
  evolutionx: { field: "currently_maintained", kind: "active" },
  genesisos: { field: "isMaintained", kind: "active" },
  lunaris: { field: "currently_maintained", kind: "active" },
  matrixx: { field: "active", kind: "active" },
  mistos: { field: "enabled", kind: "active" },
  paranoidandroid: { field: "active", kind: "active" },
  pixelexperience: { field: "supported_versions", kind: "all-deprecated" },
  pixelextended: { field: "status", kind: "status" },
  pixelos: { field: "active", kind: "active" },
  pixelstar: { field: "active", kind: "active" },
  pixysos: { field: "supported_bases", kind: "status-in-list" },
  "project-sakura": { field: "active", kind: "active" },
  "tequila-os": { field: "discontinued", kind: "discontinued" },
  "the-kraken-project": { field: "deprecated", kind: "deprecated" },
  witaqua: { field: "deprecated", kind: "deprecated" },
  "yaap-aosp": { field: "status", kind: "status" },
};

const LIFECYCLE_STATUS_VALUES: Record<string, "supported" | "unsupported"> = {
  active: "supported",
  inactive: "unsupported",
  stable: "supported",
  discontinued: "unsupported",
  "not-maintained": "unsupported",
  deprecated: "unsupported",
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function findLifecycleEntry(
  data: unknown,
  codename: string,
  field: string,
): Record<string, unknown> | null {
  const wanted = codename.toLowerCase();
  const search = (node: unknown): Record<string, unknown> | null => {
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = search(item);
        if (found) return found;
      }
      return null;
    }
    if (!isObject(node)) return null;
    if (
      typeof node.codename === "string" &&
      node.codename.toLowerCase() === wanted
    ) {
      return node;
    }
    if (
      typeof node.device === "string" &&
      node.device.toLowerCase() === wanted &&
      field in node
    ) {
      return node;
    }
    for (const [key, value] of Object.entries(node)) {
      if (key.toLowerCase() === wanted && isObject(value)) return value;
    }
    for (const value of Object.values(node)) {
      const found = search(value);
      if (found) return found;
    }
    return null;
  };

  const found = search(data);
  if (found) return found;
  if (isObject(data)) {
    if (
      Array.isArray(data.response) &&
      data.response.length > 0 &&
      isObject(data.response[0])
    ) {
      return data.response[0];
    }
    if (field in data) return data;
  }
  return null;
}

function hashKey(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function liveSourceSamples(
  mappings: readonly Mapping[],
  perSource: number,
): AccuracySample[] {
  const supported = new Set([
    "lineageos",
    "lunaris",
    "baikalos",
    "halogen-os",
    "crdroid",
    "alphadroid",
    "derpfest",
    "pixelexperience",
    "lineageos-microg",
    "projectpixelage",
  ]);
  const byRom = new Map<string, Mapping[]>();
  for (const mapping of mappings) {
    if (!supported.has(mapping.romId)) continue;
    const list = byRom.get(mapping.romId) ?? [];
    list.push(mapping);
    byRom.set(mapping.romId, list);
  }
  const samples: AccuracySample[] = [];
  for (const [romId, list] of byRom) {
    const selected = [...list]
      .map((mapping) => ({
        mapping,
        order:
          hashKey(`${mapping.romId}/${mapping.vendor}/${mapping.codename}`) +
          `${mapping.vendor}/${mapping.codename}`,
      }))
      .sort((a, b) => a.order.localeCompare(b.order))
      .slice(0, perSource);
    for (const { mapping } of selected) {
      samples.push({
        field: "mapping.build",
        key: `${romId}/${mapping.vendor}/${mapping.codename}`,
        claim: {
          rom: mapping.romId,
          device: `${mapping.vendor}/${mapping.codename}`,
          build: mapping.build,
          buildKind: mapping.buildKind,
        },
        source: "source",
        sourceUrl: mapping.referenceUrl,
        referenceUrl: mapping.referenceUrl,
      });
    }
  }
  return samples;
}

function compareIfClaimed(
  claim: Record<string, unknown>,
  key: string,
  live: unknown,
): string | null {
  if (!(key in claim)) return null;
  const claimed = claim[key];
  if (claimed === live) return null;
  return `${key}: claimed ${JSON.stringify(claimed)}, live ${JSON.stringify(live)}`;
}

function checkSample(
  sample: AccuracySample,
  facts: LiveFacts | null,
  error: string | null,
): LiveCheck {
  const base = {
    field: sample.field,
    key: sample.key,
    sourceUrl: sample.sourceUrl,
  };
  if (error) {
    return { ...base, status: "error", detail: error };
  }
  if (!facts) {
    return {
      ...base,
      status: "unverified",
      detail: "no automated live verifier for this source/field",
    };
  }

  const claim = sample.claim;
  const differences: string[] = [];
  let compared = 0;
  const compare = (
    target: Record<string, unknown>,
    key: string,
    live: unknown,
  ) => {
    if (!(key in target)) return;
    compared++;
    const difference = compareIfClaimed(target, key, live);
    if (difference) differences.push(difference);
  };

  if (sample.field === "mapping.build" || sample.field === "mapping.support") {
    const build = claim.build as Record<string, unknown> | null | undefined;
    if (build && typeof build === "object") {
      if (facts.supported.date) compare(build, "date", facts.date);
      if (facts.supported.securityPatch) {
        compare(build, "securityPatch", facts.securityPatch);
      }
      if (facts.supported.androidVersion) {
        compare(build, "androidVersion", facts.androidVersion);
      }
    }
    if (
      "buildKind" in claim &&
      claim.buildKind !== "unknown" &&
      facts.supported.buildKind
    ) {
      compare(claim, "buildKind", facts.buildKind);
    }
  }
  if (sample.field === "mapping.securityPatch") {
    if (facts.supported.securityPatch) {
      compare(claim, "securityPatch", facts.securityPatch);
      if (facts.supported.date) compare(claim, "buildDate", facts.date);
    }
  }
  if (sample.field === "mapping.androidVersion") {
    if (facts.supported.androidVersion) {
      compare(claim, "androidVersion", facts.androidVersion);
      if (facts.supported.date) compare(claim, "buildDate", facts.date);
    }
  }
  if (sample.field === "mapping.buildKind" && facts.supported.buildKind) {
    compare(claim, "buildKind", facts.buildKind);
    if (facts.supported.date) compare(claim, "buildDate", facts.date);
  }

  if (compared === 0) {
    return {
      ...base,
      status: "unverified",
      detail: "live source does not publish this field",
    };
  }
  if (differences.length > 0) {
    return { ...base, status: "mismatch", detail: differences.join("; ") };
  }
  return { ...base, status: "match", detail: "live source agrees" };
}

/**
 * Verify deterministic sample claims against live source endpoints. This is
 * opt-in (`ACCURACY_LIVE=1`) because it depends on upstream availability; the
 * offline audit remains deterministic and network-free.
 */
export async function verifyLiveSamples(
  samples: readonly AccuracySample[],
  mappings: readonly Mapping[] = [],
  reviews: AccuracyReviews | null = null,
): Promise<LiveReport> {
  const facts = new Map<string, Promise<LiveFacts | null>>();
  const mappingByKey = new Map(
    mappings.map((mapping) => [
      `${mapping.romId}/${mapping.vendor}/${mapping.codename}`,
      mapping,
    ]),
  );
  const liveFor = async (
    sample: AccuracySample,
  ): Promise<{ facts: LiveFacts | null; error: string | null }> => {
    const parts = sample.key.split("/");
    if (parts.length < 3) return { facts: null, error: null };
    const [romId, , codename] = parts;
    const sourceUrl = sample.sourceUrl;
    const mapping = mappingByKey.get(sample.key);
    const androidVersion = mapping?.build?.androidVersion ?? null;
    const cacheKey = `${romId}\0${codename}\0${sourceUrl ?? ""}\0${androidVersion ?? ""}`;
    const supported =
      romId === "lineageos" ||
      romId === "lunaris" ||
      romId === "baikalos" ||
      romId === "halogen-os" ||
      romId === "crdroid" ||
      romId === "alphadroid" ||
      romId === "derpfest" ||
      romId === "pixelexperience" ||
      romId === "lineageos-microg" ||
      romId === "projectpixelage";
    if (!supported || !sample.field.startsWith("mapping.")) {
      return { facts: null, error: null };
    }
    if (
      sample.field === "mapping.relockSupported" ||
      sample.field === "mapping.relockUnsupported" ||
      sample.field === "mapping.verifiedBoot" ||
      sample.field === "mapping.lifecycle"
    ) {
      return { facts: null, error: null };
    }
    if (!facts.has(cacheKey)) {
      facts.set(
        cacheKey,
        (async () => {
          switch (romId) {
            case "lineageos":
              return liveLineageos(codename);
            case "lunaris":
              return liveLunaris(sourceUrl);
            case "baikalos":
              return liveBaikalos(sourceUrl);
            case "halogen-os":
              return liveHalogen(codename);
            case "crdroid":
              return liveCrdroid(codename, sourceUrl, androidVersion);
            case "alphadroid":
              return liveAlphadroid(codename);
            case "derpfest":
              return liveDerpfest(codename);
            case "pixelexperience":
              return livePixelExperience(codename);
            case "lineageos-microg":
              return liveMicrog(codename);
            case "projectpixelage":
              return livePixelAge(codename);
            default:
              return null;
          }
        })(),
      );
    }
    try {
      return { facts: await facts.get(cacheKey)!, error: null };
    } catch (error) {
      if (error instanceof UnverifiedError) {
        return { facts: null, error: null };
      }
      return {
        facts: null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  };

  const pageCache = new Map<string, Promise<string>>();
  const page = (url: string): Promise<string> => {
    let pending = pageCache.get(url);
    if (!pending) {
      pending = fetchText(url);
      pageCache.set(url, pending);
    }
    return pending;
  };
  const stripHtml = (html: string) =>
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();

  const statementCheck = async (
    sample: AccuracySample,
  ): Promise<LiveCheck | null> => {
    const parts = sample.key.split("/");
    const romId = parts[0];
    const codename = parts[2] ?? "";
    const base = {
      field: sample.field,
      key: sample.key,
      sourceUrl: sample.sourceUrl,
    };
    const claim = sample.claim;

    if (sample.field === "mapping.verifiedBoot") {
      const statement = claim.verifiedBoot as
        { status?: string; sourceUrl?: string } | null | undefined;
      if (!statement?.sourceUrl) return null;
      if (romId === "axp-os") {
        const raw = githubBlobToRaw(statement.sourceUrl);
        if (!raw) {
          return {
            ...base,
            status: "mismatch",
            detail: "AXP.OS source is not a GitHub blob URL",
          };
        }
        const text = await page(raw);
        const values = [
          ...text.matchAll(/^verifiedboot_(?:pro|slim):\s*(.+?)\s*$/gm),
        ]
          .map((match) => match[1]!.trim().replace(/^["']|["']$/g, ""))
          .filter(Boolean);
        const liveSupported = values.some((value) => /^v\d/i.test(value));
        const claimedSupported = statement.status === "supported";
        if (liveSupported === claimedSupported) {
          return {
            ...base,
            status: "match",
            detail: "live AXP.OS device page agrees on verified boot",
          };
        }
        return {
          ...base,
          status: "mismatch",
          detail: `AXP.OS device page: claimed ${JSON.stringify(statement.status)}, live values ${JSON.stringify(values)}`,
        };
      }
      const text = stripHtml(await page(statement.sourceUrl));
      if (statement.status === "supported" && /verified boot/i.test(text)) {
        return {
          ...base,
          status: "match",
          detail: "live page documents verified boot",
        };
      }
      return {
        ...base,
        status: "mismatch",
        detail: "live page does not contain the verified-boot statement",
      };
    }

    if (sample.field === "mapping.lifecycle") {
      const statement = claim.lifecycle as
        | { status?: string; summary?: string; sourceUrl?: string }
        | null
        | undefined;
      if (!statement?.sourceUrl || !statement.summary) return null;
      if (romId === "sparkos") {
        const html = await page(statement.sourceUrl);
        const script = html.match(
          /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
        );
        if (!script) {
          return {
            ...base,
            status: "mismatch",
            detail: "live SparkOS page has no embedded roster",
          };
        }
        const data: unknown = JSON.parse(script[1]!);
        const entry = findLifecycleEntry(data, codename, "active");
        const actual =
          entry && typeof entry.active === "boolean"
            ? entry.active
              ? "supported"
              : "unsupported"
            : null;
        if (actual === statement.status) {
          return {
            ...base,
            status: "match",
            detail: "live SparkOS roster agrees on lifecycle",
          };
        }
        return {
          ...base,
          status: "mismatch",
          detail: `live SparkOS roster: claimed ${JSON.stringify(statement.status)}, active ${JSON.stringify(entry?.active)}`,
        };
      }
      const spec = LIFECYCLE_CHECKS[romId];
      if (spec) {
        const rawUrl =
          githubBlobToRaw(statement.sourceUrl) ?? statement.sourceUrl;
        const raw = await page(rawUrl);
        let data: unknown = null;
        try {
          data = JSON.parse(raw);
        } catch {
          // Fall back to the page text check below.
        }
        if (data !== null) {
          const entry = findLifecycleEntry(data, codename, spec.field);
          if (!entry) {
            return {
              ...base,
              status: "mismatch",
              detail: `live source has no ${codename} entry`,
            };
          }
          const value = entry[spec.field];
          let actual: "supported" | "unsupported" | null = null;
          if (spec.kind === "active" && typeof value === "boolean") {
            actual = value ? "supported" : "unsupported";
          } else if (spec.kind === "all-deprecated" && Array.isArray(value)) {
            const flags = value.flatMap((item) =>
              isObject(item) && typeof item.deprecated === "boolean"
                ? [item.deprecated]
                : [],
            );
            if (flags.length > 0) {
              actual = flags.every((flag) => flag)
                ? "unsupported"
                : "supported";
            }
          } else if (
            (spec.kind === "deprecated" || spec.kind === "discontinued") &&
            typeof value === "boolean"
          ) {
            actual = value ? "unsupported" : "supported";
          } else if (spec.kind === "status" && typeof value === "string") {
            actual =
              LIFECYCLE_STATUS_VALUES[value.trim().toLowerCase()] ?? null;
          } else if (spec.kind === "status-in-list" && Array.isArray(value)) {
            actual =
              value
                .flatMap((item) =>
                  isObject(item) && typeof item.status === "string"
                    ? [
                        LIFECYCLE_STATUS_VALUES[
                          item.status.trim().toLowerCase()
                        ],
                      ]
                    : [],
                )
                .find((status): status is "supported" | "unsupported" =>
                  Boolean(status),
                ) ?? null;
          }
          if (actual === statement.status) {
            return {
              ...base,
              status: "match",
              detail: "live source agrees on lifecycle",
            };
          }
          return {
            ...base,
            status: "mismatch",
            detail: `live source: claimed ${JSON.stringify(statement.status)}, ${spec.field} ${JSON.stringify(value)}`,
          };
        }
      }
      const text = stripHtml(await page(statement.sourceUrl));
      if (text.toLowerCase().includes(statement.summary.toLowerCase())) {
        return {
          ...base,
          status: "match",
          detail: "live page states the lifecycle label",
        };
      }
      return {
        ...base,
        status: "mismatch",
        detail: `live page does not contain "${statement.summary}"`,
      };
    }

    if (
      sample.field === "mapping.relockSupported" ||
      sample.field === "mapping.relockUnsupported"
    ) {
      const statement = claim.relock as
        { status?: string; sourceUrl?: string } | null | undefined;
      if (!statement?.sourceUrl) return null;
      if (romId === "axp-os") {
        const raw = githubBlobToRaw(statement.sourceUrl);
        if (!raw) {
          return {
            ...base,
            status: "mismatch",
            detail: "AXP.OS source is not a GitHub blob URL",
          };
        }
        const text = await page(raw);
        const values = [
          ...text.matchAll(
            /^relockable_(?:pro|slim):\s*["']?(yes|no)["']?\s*$/gm,
          ),
        ].map((match) => match[1]!.toLowerCase());
        const liveSupported = values.includes("yes");
        const claimedSupported = statement.status === "supported";
        if (liveSupported === claimedSupported) {
          return {
            ...base,
            status: "match",
            detail: "live AXP.OS device page agrees on relocking",
          };
        }
        return {
          ...base,
          status: "mismatch",
          detail: `AXP.OS device page: claimed ${JSON.stringify(statement.status)}, live values ${JSON.stringify(values)}`,
        };
      }
      if (romId === "eos") {
        const text = stripHtml(await page(statement.sourceUrl));
        const phrase =
          statement.status === "supported"
            ? /bootloader lockable/i
            : /bootloader not lockable/i;
        if (phrase.test(text)) {
          return {
            ...base,
            status: "match",
            detail: "live /e/OS page states the relock status",
          };
        }
        return {
          ...base,
          status: "mismatch",
          detail: "live /e/OS page does not contain the relock phrase",
        };
      }
      if (romId === "iode") {
        const records = parseIodeHtml(await page(statement.sourceUrl));
        const record = records.find(
          (entry) => entry.codename.toLowerCase() === codename.toLowerCase(),
        );
        const actual = record?.relock?.status ?? null;
        if (actual === statement.status) {
          return {
            ...base,
            status: "match",
            detail: "live iodéOS table agrees",
          };
        }
        return {
          ...base,
          status: "mismatch",
          detail: `iodéOS table: claimed ${JSON.stringify(statement.status)}, live ${JSON.stringify(actual)}`,
        };
      }
      if (romId === "calyxos") {
        const text = stripHtml(await page(statement.sourceUrl));
        if (
          statement.status === "supported" &&
          /locked bootloader/i.test(text)
        ) {
          return {
            ...base,
            status: "match",
            detail: "live CalyxOS page names the locked bootloader",
          };
        }
        return {
          ...base,
          status: "mismatch",
          detail: "live CalyxOS page does not contain the relock wording",
        };
      }
      if (romId === "grapheneos") {
        const text = stripHtml(await page(statement.sourceUrl));
        if (/bootloader/i.test(text) && /lock/i.test(text)) {
          return {
            ...base,
            status: "match",
            detail: "live GrapheneOS page documents bootloader locking",
          };
        }
        return {
          ...base,
          status: "mismatch",
          detail: "live GrapheneOS page does not contain the relock wording",
        };
      }
    }
    return null;
  };

  const existing = new Set(
    samples.map((sample) => `${sample.field}\0${sample.key}`),
  );
  const extra = liveSourceSamples(mappings, 6).filter(
    (sample) => !existing.has(`${sample.field}\0${sample.key}`),
  );
  const allSamples = [...samples, ...extra];
  const rawChecks = await mapLimit<AccuracySample, LiveCheck>(
    allSamples,
    4,
    async (sample) => {
      try {
        const statement = await statementCheck(sample);
        if (statement) return statement;
        const live = await liveFor(sample);
        let check = checkSample(sample, live.facts, live.error);
        if (
          check.status === "unverified" &&
          sample.field === "mapping.support" &&
          sample.sourceUrl
        ) {
          const response = await fetchWithTimeout(sample.sourceUrl);
          await response.body?.cancel();
          check = response.ok
            ? {
                ...check,
                status: "match",
                detail: "live citation URL resolves; no build metadata claimed",
              }
            : {
                ...check,
                status: "mismatch",
                detail: `citation URL returned HTTP ${response.status}`,
              };
        }
        return check;
      } catch (error) {
        return {
          field: sample.field,
          key: sample.key,
          sourceUrl: sample.sourceUrl,
          status: "error",
          detail: error instanceof Error ? error.message : String(error),
        };
      }
    },
  );
  const checks: LiveCheck[] = rawChecks.map((check, index) => {
    if (check.status !== "unverified" || !reviews) return check;
    const sample = allSamples[index]!;
    const review = reviews.entries[accuracyReviewKey(sample)];
    if (
      !review ||
      review.status !== "accepted" ||
      review.claimHash !== accuracyClaimHash(sample.claim)
    ) {
      return check;
    }
    return {
      ...check,
      status: "reviewed",
      detail: `manually reviewed ${review.reviewedAt}: ${review.note}`,
    };
  });
  const count = (status: LiveStatus) =>
    checks.filter((check) => check.status === status).length;
  return {
    enabled: true,
    checkedAt: new Date().toISOString(),
    summary: {
      total: checks.length,
      match: count("match"),
      mismatch: count("mismatch"),
      unverified: count("unverified"),
      reviewed: count("reviewed"),
      error: count("error"),
    },
    checks,
  };
}
