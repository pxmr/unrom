import { normalizedRomDeviceSchema } from "../normalized.ts";
import type { NormalizedRomDevice } from "../normalized.ts";
import { expandCodename } from "../data/identity.ts";

export type RawDevice = Record<string, unknown>;

export interface DeviceEntry {
  device: RawDevice;
  codename?: string | null;
  group?: string | null;
}

export interface LifecycleConfig {
  /** Dotted path to the source's lifecycle/status field. */
  field: string;
  /** Map a lowercased field value to a lifecycle statement. */
  values: Record<
    string,
    { status: "supported" | "unsupported"; summary: string }
  >;
  /** Static roster/page URL that states the fact. */
  sourceUrl?: string;
  /** Dotted path to a per-device source URL, when it varies by entry. */
  sourceUrlField?: string;
}

/**
 * Declarative description of a ROM source. Sources whose raw shape does not fit
 * these primitives get a hand-written parser instead (see `pixelos.ts`).
 */
export interface DeviceSource {
  id: string;
  romName: string;
  file: string;
  select: (data: unknown) => DeviceEntry[];
  codename?: string[];
  name?: string[];
  brand?: string[];
  referenceUrl?: string[];
  /** Deterministic per-device page, built from the codename when `referenceUrl`
   * is absent. A `{codename}` placeholder is substituted. */
  referencePage?: string;
  /**
   * Force the citation kind when the selected value is one the pipeline built
   * (DerpFest's SourceForge folder), not one the source published. Such a URL
   * must be probed before it is published.
   */
  referenceKind?: "observed" | "derived";
  /** Correct display names where upstream mislabels a codename. */
  nameCorrections?: Record<string, string>;
  codenameCorrections?: Record<string, string>;
  brandCorrections?: Record<string, string>;
  /** Dotted paths to the newest build's date and its security patch level. */
  buildDate?: string[];
  securityPatch?: string[];
  /** Dotted path to the upstream Android API level (e.g. `os_sdk_level`). */
  androidSdkLevel?: string[];
  /** Dotted path to an already-normalized Android version (e.g. `androidVersion`). */
  androidVersion?: string[];
  /** Extract a major Android version from a release filename (group 1). */
  androidVersionFromFilename?: {
    path: string[];
    pattern: RegExp;
  };
  /** Dotted paths to the source's own official/unofficial statement. */
  buildKind?: string[];
  /** A per-device lifecycle/maintenance statement from an explicit field. */
  lifecycle?: LifecycleConfig;
}

export interface RecordInput {
  romId: string;
  romName: string;
  codename: string;
  name?: string | null;
  names?: string[];
  brand?: string | null;
  referenceUrl?: string | null;
  referenceKind?: "observed" | "derived";
  reportedCodename?: string | null;
  /** Defaults to true; false means the source lists the device without a build. */
  hasBuild?: boolean;
  /** `YYYY-MM-DD`, when the source publishes the newest build's metadata. */
  buildDate?: string | null;
  securityPatch?: string | null;
  /** Android version derived from the source's API level, e.g. `17`. */
  androidVersion?: string | null;
  /** The source's own statement that the build is official or not. */
  buildKind?: "official" | "unofficial" | "unknown";
  /** A device-scoped bootloader-unlock statement published by this source. */
  bootloaderUnlock?: {
    status: "supported" | "conditional" | "unsupported" | "unknown";
    summary: string;
    sourceName: string;
    sourceUrl: string;
    guideUrl?: string | null;
  } | null;
  /** A device-scoped relock statement published by this source. */
  relock?: {
    status: "supported" | "unsupported" | "unknown";
    summary: string;
    sourceUrl: string;
    verifiedAt: string;
  } | null;
  /** A device-scoped lifecycle statement published by this source. */
  lifecycle?: {
    status: "supported" | "unsupported" | "unknown";
    summary: string;
    sourceUrl: string;
  } | null;
}

/** Build a validated record, filling the optional fields with defaults. */
export function buildRecord(input: RecordInput): NormalizedRomDevice {
  return normalizedRomDeviceSchema.parse({
    name: null,
    brand: null,
    referenceUrl: null,
    ...input,
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Rosters keep retired builds in place with `enabled: false`; those are not
// supported devices and must not produce records.
function keepDevice(device: unknown, enabledKey: string | undefined): boolean {
  if (!enabledKey || !isObject(device)) return true;
  return device[enabledKey] !== false;
}

// A reference must be a citation a human can open and check: the ROM's own page
// or a device-specific thread. Contact links, download artifacts and store pages
// are not citations. These are demoted to the source's deterministic
// `referencePage` (class B) or left uncited (class C/D) instead.
const CONTACT_HOSTS = new Set([
  "t.me",
  "telegram.me",
  "telegram.dog",
  "telegram.org",
  "discord.com",
  "discord.gg",
]);

export function isCitation(url: string | null): url is string {
  if (!url) return false;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;

  const host = parsed.hostname.toLowerCase();
  for (const blocked of CONTACT_HOSTS) {
    if (host === blocked || host.endsWith(`.${blocked}`)) return false;
  }
  if (parsed.pathname.toLowerCase().endsWith(".zip")) return false;
  // A release asset is a download, not a page that names the device: GitHub
  // answers `releases/download/<tag>` with 404 unless the file exists.
  if (parsed.pathname.includes("/releases/download/")) return false;
  if (
    (host === "pling.com" || host === "www.pling.com") &&
    parsed.pathname.startsWith("/p/")
  ) {
    return false;
  }

  return true;
}

/**
 * Every URL a reference path yields. A path that maps over a list can produce
 * several citations (PixysOS publishes one thread per supported base); each is
 * kept separate, because a joined list is not a URL a reader can open. Keeping
 * them apart also lets the shared-reference rule drop a URL that names several
 * devices instead of pinning it to one.
 */
function referenceUrls(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => referenceUrls(item));
  const url = str(value);
  return url ? [url] : [];
}

export function str(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (Array.isArray(value)) {
    const parts = value
      .map(str)
      .filter((part): part is string => part !== null);
    return parts.length ? parts.join(", ") : null;
  }
  if (isObject(value)) return str(value.name);
  return null;
}

/**
 * Resolve a dotted path against an object. A segment ending in `[]` maps over an
 * array, e.g. `supported_versions[].version_code`.
 */
function pluck(root: unknown, path: string): unknown {
  let current: unknown[] = [root];

  for (const segment of path.split(".")) {
    const map = segment.endsWith("[]");
    const key = map ? segment.slice(0, -2) : segment;
    const next: unknown[] = [];

    for (const node of current) {
      const value = key === "" ? node : isObject(node) ? node[key] : undefined;
      if (map) {
        if (Array.isArray(value)) next.push(...value);
      } else if (value !== undefined) {
        next.push(value);
      }
    }

    current = next;
  }

  if (current.length === 0) return undefined;
  return current.length === 1 ? current[0] : current;
}

// Android's published API levels. A future level is left unknown until this
// table is extended rather than guessed from an arithmetic pattern.
const ANDROID_VERSION_BY_SDK: Record<number, string> = {
  21: "5.0",
  22: "5.1",
  23: "6.0",
  24: "7.0",
  25: "7.1",
  26: "8.0",
  27: "8.1",
  28: "9",
  29: "10",
  30: "11",
  31: "12",
  32: "12L",
  33: "13",
  34: "14",
  35: "15",
  36: "16",
  37: "17",
};

/** Translate an upstream Android API level into its public version, or null. */
export function androidVersionFromSdk(value: unknown): string | null {
  const raw = typeof value === "number" ? value : Number(str(value) ?? "");
  if (!Number.isInteger(raw)) return null;
  return ANDROID_VERSION_BY_SDK[raw] ?? null;
}

const ANDROID_VERSION_BY_NAME: Record<string, string> = {
  ten: "10",
  eleven: "11",
  twelve: "12",
  thirteen: "13",
  fourteen: "14",
  fifteen: "15",
  sixteen: "16",
  seventeen: "17",
  eighteen: "18",
  nineteen: "19",
  twenty: "20",
  trece: "13",
};

/**
 * Normalize an Android version a source states as a number or release name
 * (`17`, `v16.2`, `Android 11`, `Thirteen`, `thirteen_plus`). Only call this on
 * fields known to mean the Android version, not on generic ROM version fields.
 */
export function androidVersionFromName(value: unknown): string | null {
  const raw =
    typeof value === "number"
      ? String(value)
      : typeof value === "string"
        ? value.trim().toLowerCase()
        : "";
  if (!raw) return null;

  const numeric = raw.match(/^(?:android\s+)?v?(\d{1,2})(?:\.\d+)*$/i);
  if (numeric) {
    const version = Number(numeric[1]);
    return version >= 8 && version <= 25 ? String(version) : null;
  }

  const key = raw.replace(/^android\s+/, "").split(/[\s_-]+/)[0] ?? "";
  return ANDROID_VERSION_BY_NAME[key] ?? null;
}

function lifecycleFor(
  device: RawDevice,
  config: LifecycleConfig | undefined,
): NormalizedRomDevice["lifecycle"] {
  if (!config) return null;
  const raw = pluck(device, config.field);
  const value = Array.isArray(raw) ? raw[0] : raw;
  const key =
    typeof value === "string"
      ? value.trim().toLowerCase()
      : typeof value === "boolean" || typeof value === "number"
        ? String(value)
        : null;
  if (!key) return null;
  const mapped = config.values[key];
  if (!mapped) return null;
  const sourceUrl =
    config.sourceUrl ??
    (config.sourceUrlField ? str(pluck(device, config.sourceUrlField)) : null);
  if (!sourceUrl) return null;
  return { status: mapped.status, summary: mapped.summary, sourceUrl };
}

function pickAndroidVersion(
  device: RawDevice,
  keys: string[] | undefined,
): string | null {
  if (!keys) return null;
  for (const key of keys) {
    const value = pluck(device, key);
    const values = Array.isArray(value) ? value : [value];
    let latest: string | null = null;
    for (const item of values) {
      const version = androidVersionFromName(item);
      if (version && (!latest || Number(version) > Number(latest))) {
        latest = version;
      }
    }
    if (latest) return latest;
  }
  return null;
}

/**
 * Normalize a date a source publishes. Accepts `YYYY-MM-DD`, an ISO timestamp,
 * or a Unix timestamp in seconds or milliseconds; anything else is null so a
 * malformed value never reaches the dataset.
 */
export function normalizeDate(value: unknown): string | null {
  const raw = str(value);
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) return raw.slice(0, 10);

  const number = Number(raw);
  if (!Number.isFinite(number) || number < 1_000_000_000) return null;
  const date = new Date(number > 1e12 ? number : number * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function pick(device: RawDevice, keys: string[] | undefined): string | null {
  if (!keys) return null;
  for (const key of keys) {
    const value = str(pluck(device, key));
    if (value) return value;
  }
  return null;
}

/**
 * A source that publishes an official/unofficial flag uses its own word. A
 * value that is neither (a flavour, a build type) is no statement at all.
 */
export function normalizeBuildKind(
  value: unknown,
): "official" | "unofficial" | "unknown" {
  const raw = str(value)?.toLowerCase();
  if (raw === "official") return "official";
  if (raw === "unofficial") return "unofficial";
  return "unknown";
}

export function createParser(
  source: DeviceSource,
): (raw: string) => NormalizedRomDevice[] {
  return (raw: string) => {
    const data: unknown = JSON.parse(raw);
    const entries = source.select(data);

    interface Draft {
      codename: string;
      name: string | null;
      brand: string | null;
      references: string[];
      reportedCodename: string;
      buildDate: string | null;
      securityPatch: string | null;
      androidVersion: string | null;
      buildKind: "official" | "unofficial" | "unknown";
      lifecycle: NormalizedRomDevice["lifecycle"];
    }

    const drafts: Draft[] = [];
    const byCodename = new Map<string, Draft>();

    for (const entry of entries) {
      const rawCodename =
        entry.codename ?? pick(entry.device, source.codename ?? ["codename"]);
      if (!rawCodename) continue;

      // An entry may pack several codenames (`sweet/sweetin`); each is a
      // device, and the first is the codename the roster keys the entry by.
      const parts = expandCodename(rawCodename).map(
        (part) => source.codenameCorrections?.[part] ?? part,
      );
      const primary = parts[0];

      const buildDate = normalizeDate(pick(entry.device, source.buildDate));
      const securityPatch = normalizeDate(
        pick(entry.device, source.securityPatch),
      );
      const filenameVersion = source.androidVersionFromFilename
        ? androidVersionFromName(
            pick(entry.device, source.androidVersionFromFilename.path)?.match(
              source.androidVersionFromFilename.pattern,
            )?.[1],
          )
        : null;
      const androidVersion =
        pickAndroidVersion(entry.device, source.androidVersion) ??
        filenameVersion ??
        androidVersionFromSdk(pick(entry.device, source.androidSdkLevel));
      const buildKind = normalizeBuildKind(
        pick(entry.device, source.buildKind),
      );
      const lifecycle = lifecycleFor(entry.device, source.lifecycle);

      for (const codename of parts) {
        const existing = byCodename.get(codename);
        // A roster can list several builds for one device (version branches).
        // The newest build describes the device; the identity does not change.
        if (existing) {
          if (
            buildDate &&
            (!existing.buildDate || buildDate > existing.buildDate)
          ) {
            existing.buildDate = buildDate;
            existing.securityPatch = securityPatch;
            existing.androidVersion = androidVersion;
            existing.buildKind = buildKind;
          } else if (existing.buildDate === buildDate) {
            if (!existing.securityPatch) existing.securityPatch = securityPatch;
            if (!existing.androidVersion)
              existing.androidVersion = androidVersion;
            if (existing.buildKind === "unknown")
              existing.buildKind = buildKind;
            else if (
              buildKind !== "unknown" &&
              buildKind !== existing.buildKind
            ) {
              existing.buildKind = "unknown";
            }
          }
          if (!existing.lifecycle && lifecycle) {
            existing.lifecycle = lifecycle;
          }
          continue;
        }

        const draft: Draft = {
          codename,
          name:
            source.nameCorrections?.[codename] ??
            pick(entry.device, source.name ?? ["name"]),
          brand:
            source.brandCorrections?.[codename] ??
            pick(entry.device, source.brand ?? ["brand"]) ??
            entry.group ??
            null,
          references: [
            ...new Set(
              (source.referenceUrl ?? [])
                .flatMap((key) => referenceUrls(pluck(entry.device, key)))
                .filter(isCitation),
            ),
          ],
          reportedCodename: primary,
          buildDate,
          securityPatch,
          androidVersion,
          buildKind,
          lifecycle,
        };
        byCodename.set(codename, draft);
        drafts.push(draft);
      }
    }

    // A raw URL is only a device-specific citation if it is unique to one
    // record; a URL shared across devices is not device-specific.
    const counts = new Map<string, number>();
    for (const draft of drafts) {
      for (const url of draft.references) {
        counts.set(url, (counts.get(url) ?? 0) + 1);
      }
    }

    return drafts.map((draft) => {
      const citation = draft.references.find((url) => counts.get(url) === 1);
      const derivedPage = source.referencePage?.includes("{codename}") ?? false;

      return normalizedRomDeviceSchema.parse({
        romId: source.id,
        romName: source.romName,
        codename: draft.codename,
        name: draft.name,
        brand: draft.brand,
        referenceUrl:
          citation ??
          (source.referencePage
            ? source.referencePage.replace("{codename}", draft.codename)
            : null),
        // A URL the source published is observed; a page we build from the
        // codename is only a guess until it is verified. A source can also
        // declare that what it selected was built by the pipeline.
        referenceKind:
          source.referenceKind ??
          (citation || !derivedPage ? "observed" : "derived"),
        reportedCodename: draft.reportedCodename,
        buildDate: draft.buildDate,
        securityPatch: draft.securityPatch,
        androidVersion: draft.androidVersion,
        buildKind: draft.buildKind,
        lifecycle: draft.lifecycle,
      });
    });
  };
}

export const selectors = {
  array: (data: unknown): DeviceEntry[] =>
    (Array.isArray(data) ? data : []).map((device) => ({
      device: isObject(device) ? device : {},
    })),

  // An array where retired entries stay in place behind a boolean flag.
  arrayEnabled:
    (enabledKey: string) =>
    (data: unknown): DeviceEntry[] =>
      (Array.isArray(data) ? data : [])
        .filter((device) => keepDevice(device, enabledKey))
        .map((device) => ({
          device: isObject(device) ? device : {},
        })),

  devices:
    (key: string, options: { enabledKey?: string } = {}) =>
    (data: unknown): DeviceEntry[] => {
      const list = isObject(data) ? data[key] : undefined;
      return (Array.isArray(list) ? list : [])
        .filter((device) => keepDevice(device, options.enabledKey))
        .map((device) => ({
          device: isObject(device) ? device : {},
        }));
    },

  grouped:
    (skip: string[] = []) =>
    (data: unknown): DeviceEntry[] => {
      const entries: DeviceEntry[] = [];
      if (!isObject(data)) return entries;

      for (const [group, value] of Object.entries(data)) {
        if (skip.includes(group) || !isObject(value)) continue;
        for (const [codename, info] of Object.entries(value)) {
          entries.push({
            codename,
            group,
            device: isObject(info) ? info : { name: info },
          });
        }
      }

      return entries;
    },
};
