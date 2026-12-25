import Database from "better-sqlite3";
import { and, asc, desc, eq, isNotNull, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type {
  BootloaderPolicy,
  BootloaderPolicyScope,
  BootloaderPolicyStatus,
  BrandSummary,
  BrowseDevice,
  CurrentSupportDevice,
  BuildInfo,
  BuildKind,
  DeviceDetail,
  DeviceBootloaderUnlock,
  DeviceBootloaderUnlockRecord,
  LifecycleInfo,
  DeviceOption,
  DeviceVariant,
  LetterSummary,
  DeviceMatch,
  Mapping,
  Meta,
  RecentBuild,
  RelockInfo,
  RegistryEntry,
  RomChip,
  RomDetail,
  RomSourceHealth,
  RomStatus,
  RomSummary,
  RomSupport,
  SearchResponse,
  SupportRankingDevice,
  VerifiedBootInfo,
  Summary,
  ReferenceKind,
  VendorSupport,
  VendorSupportRecord,
} from "@unrom/contract";

import {
  aliases,
  bootloaderPolicies,
  deviceVariants,
  devices,
  meta,
  registry,
  romDevices,
  roms,
} from "../db/schema.ts";
import { vendorName } from "./identity.ts";
import { BUILD_SOURCES } from "./build-sources.ts";
import { HARDENED_ROMS } from "./hardening.ts";
import { installGuide, projectInstallGuide } from "./install-guides.ts";

// Order by the first letter/digit so leading punctuation (e.g. "/e/OS") does not
// push a name to the top. Display names are left untouched.
const sortKey = (value: string): string =>
  value.replace(/^[^\p{L}\p{N}]+/u, "").toLowerCase();

// The column is plain text; only these two values are ever written.
const asReferenceKind = (value: string): ReferenceKind =>
  value === "derived" ? "derived" : "observed";

const asBuildKind = (value: string): BuildKind =>
  value === "official" || value === "unofficial" ? value : "unknown";

const parseBootloaderUnlock = (
  raw: string | null,
): DeviceBootloaderUnlock | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<DeviceBootloaderUnlock>;
    if (
      typeof value.status !== "string" ||
      typeof value.summary !== "string" ||
      typeof value.sourceName !== "string" ||
      typeof value.sourceUrl !== "string" ||
      typeof value.checkedAt !== "string" ||
      (value.guideUrl !== null && typeof value.guideUrl !== "string")
    ) {
      return null;
    }
    return {
      ...(value as DeviceBootloaderUnlock),
      guideUrl: value.guideUrl ?? null,
    };
  } catch {
    return null;
  }
};

/** The relock statement stored with an edge, in its own words. */
const relockInfo = (edge: Edge): RelockInfo | null => {
  const { relockStatus, relockSummary, relockSourceUrl, relockVerifiedAt } =
    edge;
  const scope = edge.relockScope;
  if (
    relockStatus === null ||
    relockSummary === null ||
    relockSourceUrl === null ||
    relockVerifiedAt === null ||
    (scope !== "rom" && scope !== "device")
  ) {
    return null;
  }
  return {
    status: relockStatus as RelockInfo["status"],
    summary: relockSummary,
    sourceUrl: relockSourceUrl,
    verifiedAt: relockVerifiedAt,
    scope,
  };
};

/** The verified-boot statement stored with an edge, in its own words. */
const verifiedBootInfo = (edge: Edge): VerifiedBootInfo | null => {
  const {
    verifiedBootStatus,
    verifiedBootSummary,
    verifiedBootSourceUrl,
    verifiedBootVerifiedAt,
  } = edge;
  const scope = edge.verifiedBootScope;
  if (
    verifiedBootStatus === null ||
    verifiedBootSummary === null ||
    verifiedBootSourceUrl === null ||
    verifiedBootVerifiedAt === null ||
    (scope !== "rom" && scope !== "device")
  ) {
    return null;
  }
  return {
    status: verifiedBootStatus as VerifiedBootInfo["status"],
    summary: verifiedBootSummary,
    sourceUrl: verifiedBootSourceUrl,
    verifiedAt: verifiedBootVerifiedAt,
    scope,
  };
};

/** The lifecycle statement stored with an edge, in its own words. */
const lifecycleInfo = (edge: Edge): LifecycleInfo | null => {
  const { lifecycleStatus, lifecycleSummary, lifecycleSourceUrl } = edge;
  if (
    lifecycleStatus === null ||
    lifecycleSummary === null ||
    lifecycleSourceUrl === null
  ) {
    return null;
  }
  return {
    status: lifecycleStatus as LifecycleInfo["status"],
    summary: lifecycleSummary,
    sourceUrl: lifecycleSourceUrl,
  };
};

/** The build facts a source published for an edge, or null when it published none. */
const buildInfo = (edge: Edge): BuildInfo | null =>
  edge.buildDate === null &&
  edge.securityPatch === null &&
  edge.androidVersion === null
    ? null
    : {
        date: edge.buildDate,
        securityPatch: edge.securityPatch,
        androidVersion: edge.androidVersion,
      };

const bySortKey = (a: string, b: string) =>
  sortKey(a).localeCompare(sortKey(b));

type Edge = typeof romDevices.$inferSelect;
type DeviceRow = typeof devices.$inferSelect;
type RomRow = typeof roms.$inferSelect;

const deviceKey = (vendor: string, codename: string) =>
  `${vendor}\0${codename}`;

/**
 * Lowercased search terms; every one must match. Bounded so a pathological
 * query cannot build unbounded SQL.
 */
function searchTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
}

function parseStringArray(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((name): name is string => typeof name === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * The stored JSON is written by the build; a malformed value must not take a
 * device page down, so it degrades to no record.
 */
function parseVendorSupport(raw: string | null): VendorSupport | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<VendorSupport> | null;
    if (
      !value ||
      typeof value.endsAt !== "string" ||
      typeof value.sourceUrl !== "string" ||
      typeof value.checkedAt !== "string"
    ) {
      return null;
    }
    return {
      endsAt: value.endsAt,
      sourceUrl: value.sourceUrl,
      checkedAt: value.checkedAt,
    };
  } catch {
    return null;
  }
}

/**
 * The stored JSON is written by the build from committed source health; a
 * malformed value must not take a ROM page down, so it degrades to no record.
 */
function romSourceHealth(raw: string | null): RomSourceHealth[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(
      (entry): entry is RomSourceHealth =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as RomSourceHealth).file === "string",
    );
  } catch {
    return [];
  }
}

export function createApi(dbPath: string) {
  const sqlite = new Database(dbPath, { readonly: true, fileMustExist: true });
  const db = drizzle(sqlite);

  // Alternate codenames grouped by the canonical device they resolve to.
  function aliasesByDevice(): Map<string, string[]> {
    const map = new Map<string, string[]>();
    for (const row of db.select().from(aliases).all()) {
      const key = deviceKey(row.vendor, row.codename);
      const list = map.get(key);
      if (list) list.push(row.alias);
      else map.set(key, [row.alias]);
    }
    for (const list of map.values()) list.sort();
    return map;
  }

  // Curation provenance per device, from the name registry.
  function registryByDevice(): Map<
    string,
    { confidence: RegistryEntry["confidence"]; sources: string[] }
  > {
    const map = new Map<
      string,
      { confidence: RegistryEntry["confidence"]; sources: string[] }
    >();
    for (const row of db.select().from(registry).all()) {
      map.set(deviceKey(row.vendor, row.codename), {
        confidence: row.confidence as RegistryEntry["confidence"],
        sources: parseStringArray(row.sources),
      });
    }
    return map;
  }

  // A canonical device row, looked up exactly.
  function findDevice(vendor: string, codename: string): DeviceRow | undefined {
    return db
      .select()
      .from(devices)
      .where(
        and(
          eq(sql`lower(${devices.vendor})`, vendor.toLowerCase()),
          eq(sql`lower(${devices.codename})`, codename.toLowerCase()),
        ),
      )
      .get();
  }

  function romNames(): Map<string, string> {
    return new Map(
      db
        .select()
        .from(roms)
        .all()
        .map((rom) => [rom.id, rom.name]),
    );
  }

  function romStatuses(): Map<string, RomStatus> {
    return new Map(
      db
        .select()
        .from(roms)
        .all()
        .map((rom) => [rom.id, rom.status as RomStatus]),
    );
  }

  function toRomSupport(
    edge: Edge,
    names: Map<string, string>,
    statuses: Map<string, RomStatus>,
    inheritedFrom: string | null = null,
  ): RomSupport {
    return {
      id: edge.romId,
      name: names.get(edge.romId) ?? edge.romId,
      referenceUrl: edge.referenceUrl,
      referenceKind: asReferenceKind(edge.referenceKind),
      inheritedFrom,
      build: buildInfo(edge),
      buildKind: asBuildKind(edge.buildKind),
      lifecycle: lifecycleInfo(edge),
      relock: relockInfo(edge),
      verifiedBoot: verifiedBootInfo(edge),
      hardened:
        edge.relockStatus === "supported" &&
        HARDENED_ROMS[edge.romId] !== undefined,
      hardening: HARDENED_ROMS[edge.romId] ?? null,
      status: statuses.get(edge.romId) ?? "unknown",
      installUrl: installGuide(
        edge.romId,
        edge.reportedCodename ?? edge.codename,
      ),
      projectInstallUrl: projectInstallGuide(edge.romId),
    };
  }

  // Device-level coverage: which build targets cover which variants.
  function deviceCoverage(): {
    variantsByMain: Map<string, string[]>;
    mainsByVariant: Map<string, string[]>;
  } {
    const variantsByMain = new Map<string, string[]>();
    const mainsByVariant = new Map<string, string[]>();
    const push = (map: Map<string, string[]>, key: string, value: string) => {
      const list = map.get(key);
      if (list) list.push(value);
      else map.set(key, [value]);
    };

    for (const row of db.select().from(deviceVariants).all()) {
      push(
        variantsByMain,
        deviceKey(row.vendor, row.codename),
        row.variantCodename,
      );
      push(
        mainsByVariant,
        deviceKey(row.vendor, row.variantCodename),
        deviceKey(row.vendor, row.codename),
      );
    }
    for (const list of variantsByMain.values()) list.sort();
    for (const list of mainsByVariant.values()) list.sort();
    return { variantsByMain, mainsByVariant };
  }

  interface DeviceQuery {
    query?: string;
    vendor?: string;
    /**
     * Display-name initial: A-Z, `#` for names starting with a digit, or
     * `other` for non-Latin and punctuation names.
     */
    letter?: string;
    /** Only devices with (`true`) or without (`false`) any ROM data. */
    hasRoms?: boolean;
    /** Only devices with a mapping whose project documents this relock status. */
    relock?: "supported" | "unsupported" | "unknown";
    /** Only devices with a build newer than this many days, counting any ROM. */
    updatedWithinDays?: number;
    /** Only devices whose ROM documents relocking, current patches and mitigations. */
    hardened?: boolean;
    /** `coverage` puts ROM-covered devices first, then sorts by name. */
    sort?: "name" | "coverage" | "roms";
    limit?: number;
    offset?: number;
  }

  function deviceFilters(options: DeviceQuery) {
    const filters = [];
    if (options.vendor) {
      filters.push(
        eq(sql`lower(${devices.vendor})`, options.vendor.toLowerCase()),
      );
    }
    const needle = options.query?.trim();
    if (needle) {
      const terms = searchTerms(needle);
      filters.push(
        and(
          ...terms.map((term) => {
            // `instr` treats `%` and `_` literally; LIKE would treat them as
            // wildcards and make a query for either match every device.
            return or(
              sql`instr(lower(${devices.codename}), ${term}) > 0`,
              sql`instr(lower(coalesce(${devices.name}, '')), ${term}) > 0`,
              // Alternate model names live in a JSON array; matching the text
              // is enough because every name is a plain string.
              sql`instr(lower(coalesce(${devices.names}, '')), ${term}) > 0`,
              sql`instr(lower(coalesce(${devices.vendor}, '')), ${term}) > 0`,
              // Match a device by any of its alternate codenames.
              sql`exists (select 1 from aliases a where a.vendor = ${devices.vendor} and a.codename = ${devices.codename} and instr(lower(a.alias), ${term}) > 0)`,
            );
          }),
        ),
      );
    }
    if (options.hasRoms !== undefined) {
      filters.push(eq(devices.covered, options.hasRoms ? 1 : 0));
    }
    if (options.updatedWithinDays !== undefined) {
      const days = Math.max(1, Math.trunc(options.updatedWithinDays));
      // Build dates are snapshot facts; the window is evaluated against today so
      // the filter keeps meaning between refreshes.
      filters.push(
        sql`exists (select 1 from rom_devices rd where rd.vendor = ${devices.vendor} and rd.codename = ${devices.codename} and rd.build_date >= date('now', ${`-${days} days`}))`,
      );
    }
    if (options.hardened) {
      const romIds = Object.keys(HARDENED_ROMS);
      filters.push(
        sql`exists (select 1 from rom_devices rd where rd.vendor = ${devices.vendor} and rd.codename = ${devices.codename} and rd.relock_status = 'supported' and rd.rom_id in (${sql.join(
          romIds.map((id) => sql`${id}`),
          sql`, `,
        )}))`,
      );
    }
    if (options.relock) {
      // A device qualifies when at least one ROM documents this relock status
      // for it; the statement may be ROM-wide or device-specific.
      filters.push(
        sql`exists (select 1 from rom_devices rd where rd.vendor = ${devices.vendor} and rd.codename = ${devices.codename} and rd.relock_status = ${options.relock})`,
      );
    }
    const letter = options.letter?.toUpperCase();
    if (letter) {
      const displayName = sql`coalesce(${devices.name}, ${devices.codename})`;
      const initial = sql`substr(${displayName}, 1, 1)`;
      filters.push(
        letter === "#"
          ? sql`${initial} GLOB '[0-9]'`
          : letter === "OTHER"
            ? sql`${initial} NOT GLOB '[A-Za-z0-9]'`
            : sql`upper(${initial}) = ${letter}`,
      );
    }
    return filters;
  }

  /** Device keys with at least one build, directly or via a covered variant. */
  function coveredDeviceKeys(): Set<string> {
    const direct = new Set<string>();
    for (const edge of db.select().from(romDevices).all()) {
      if (edge.lifecycleStatus === "unsupported") continue;
      direct.add(deviceKey(edge.vendor, edge.codename));
    }
    const coverage = deviceCoverage();
    const covered = new Set<string>();
    for (const row of db
      .select({ vendor: devices.vendor, codename: devices.codename })
      .from(devices)
      .all()) {
      const key = deviceKey(row.vendor, row.codename);
      if (
        direct.has(key) ||
        (coverage.mainsByVariant.get(key) ?? []).some((main) =>
          direct.has(main),
        )
      ) {
        covered.add(key);
      }
    }
    return covered;
  }

  function listBrands(): BrandSummary[] {
    return db
      .select({
        vendor: devices.vendor,
        deviceCount: sql<number>`count(*)`,
        withRoms: sql<number>`sum(${devices.covered})`,
      })
      .from(devices)
      .groupBy(devices.vendor)
      .all()
      .map((row) => ({
        vendor: row.vendor,
        vendorName: vendorName(row.vendor),
        deviceCount: Number(row.deviceCount),
        withRoms: Number(row.withRoms),
      }));
  }

  function toBootloaderPolicy(
    row: typeof bootloaderPolicies.$inferSelect,
  ): BootloaderPolicy {
    return {
      vendor: row.vendor,
      vendorName: row.vendorName,
      status: row.status as BootloaderPolicyStatus,
      scope: row.scope as BootloaderPolicyScope,
      summary: row.summary,
      conditions: parseStringArray(row.conditions),
      sourceUrl: row.sourceUrl,
      verifiedAt: row.verifiedAt,
    };
  }

  function listBootloaderUnlocks(): DeviceBootloaderUnlockRecord[] {
    return db
      .select({
        vendor: devices.vendor,
        codename: devices.codename,
        bootloaderUnlock: devices.bootloaderUnlock,
      })
      .from(devices)
      .where(isNotNull(devices.bootloaderUnlock))
      .all()
      .flatMap((row) => {
        const statement = parseBootloaderUnlock(row.bootloaderUnlock);
        return statement
          ? [{ vendor: row.vendor, codename: row.codename, ...statement }]
          : [];
      })
      .sort(
        (a, b) =>
          a.vendor.localeCompare(b.vendor) ||
          a.codename.localeCompare(b.codename),
      );
  }

  function listBootloaderPolicies(): BootloaderPolicy[] {
    return db
      .select()
      .from(bootloaderPolicies)
      .all()
      .map(toBootloaderPolicy)
      .sort((a, b) => a.vendorName.localeCompare(b.vendorName));
  }

  function getBootloaderPolicy(vendor: string): BootloaderPolicy | null {
    const row = db
      .select()
      .from(bootloaderPolicies)
      .where(eq(sql`lower(${bootloaderPolicies.vendor})`, vendor.toLowerCase()))
      .get();
    return row ? toBootloaderPolicy(row) : null;
  }

  function letterCounts(): LetterSummary[] {
    const covered = coveredDeviceKeys();
    const counts = new Map<
      string,
      { letter: string; deviceCount: number; withRoms: number }
    >();

    for (const row of db.select().from(devices).all()) {
      const display = row.name ?? row.codename;
      const initial = display.charAt(0).toUpperCase();
      const letter = /^[A-Z]$/.test(initial)
        ? initial
        : /^[0-9]$/.test(initial)
          ? "#"
          : "other";
      const count = counts.get(letter) ?? {
        letter,
        deviceCount: 0,
        withRoms: 0,
      };
      count.deviceCount++;
      if (covered.has(deviceKey(row.vendor, row.codename))) count.withRoms++;
      counts.set(letter, count);
    }

    const rank = (letter: string) =>
      letter === "other" ? 2 : letter === "#" ? 1 : 0;
    return [...counts.values()].sort(
      (a, b) =>
        rank(a.letter) - rank(b.letter) || a.letter.localeCompare(b.letter),
    );
  }

  function countDevices(options: DeviceQuery = {}): number {
    const filters = deviceFilters(options);
    const row = db
      .select({ count: sql<number>`count(*)` })
      .from(devices)
      .where(filters.length ? and(...filters) : undefined)
      .get();
    return Number(row?.count ?? 0);
  }

  function listDevicesPage(options: DeviceQuery = {}): BrowseDevice[] {
    const names = romNames();

    const chipsByDevice = new Map<string, RomChip[]>();
    const edgesByDevice = new Map<string, Edge[]>();
    for (const edge of db.select().from(romDevices).all()) {
      const key = deviceKey(edge.vendor, edge.codename);
      const deviceEdges = edgesByDevice.get(key) ?? [];
      deviceEdges.push(edge);
      edgesByDevice.set(key, deviceEdges);
      if (edge.lifecycleStatus === "unsupported") continue;
      let chips = chipsByDevice.get(key);
      if (!chips) {
        chips = [];
        chipsByDevice.set(key, chips);
      }
      if (!chips.some((chip) => chip.id === edge.romId)) {
        chips.push({
          id: edge.romId,
          name: names.get(edge.romId) ?? edge.romId,
        });
      }
    }

    const filters = deviceFilters(options);
    const displayName = sql`coalesce(${devices.name}, ${devices.codename})`;
    const limit =
      options.limit === undefined
        ? undefined
        : Math.min(Math.max(1, Math.trunc(options.limit)), 200);
    const offset = Math.max(0, Math.trunc(options.offset ?? 0));
    // Directory pages (a letter or a brand) put ROM-covered devices first, so
    // the first page is useful even when most of the catalogue has no builds.
    // Search and the full export keep their own ordering.
    // `sort=coverage` orders in SQL, so vendor and letter pages can paginate
    // without loading the whole directory into memory first.
    // Brand and letter pages default to coverage-first, but an explicit
    // `sort=name` is a request for alphabetical order and must win.
    const directoryOrder =
      !options.query &&
      options.sort === undefined &&
      (options.letter !== undefined || options.vendor !== undefined);
    // Names that start with a letter come first; digit-led model names ("009Z",
    // "0P3P5") go after them, the way a phone book puts "#" last. Otherwise the
    // first page of the directory reads as an arbitrary numeric dump.
    const nameRank = sql`case when lower(${displayName}) glob '[a-z]*' then 0 else 1 end`;
    const byName = [
      asc(nameRank),
      asc(sql`lower(${displayName})`),
      asc(devices.vendor),
      asc(devices.codename),
    ];
    const order =
      !directoryOrder && options.sort === "coverage"
        ? [desc(devices.covered), ...byName]
        : !directoryOrder && options.sort === "roms"
          ? // Internal: search wants the best-covered matches before it caps the
            // candidate set, not the alphabetically first ones.
            [desc(devices.romCount), ...byName]
          : byName;
    const rows = db
      .select()
      .from(devices)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(...order)
      .limit(directoryOrder ? 1_000_000_000 : (limit ?? 1_000_000_000))
      .offset(directoryOrder ? 0 : offset)
      .all();

    // Only the active property filters explain themselves; a plain list says
    // nothing about why a device is in it.
    const matchesFor = (key: string): DeviceMatch[] => {
      const edges = (edgesByDevice.get(key) ?? []).filter(
        (edge) => edge.lifecycleStatus !== "unsupported",
      );
      const matches: DeviceMatch[] = [];
      const nameOf = (romId: string) => names.get(romId) ?? romId;

      if (options.relock === "supported") {
        for (const edge of edges) {
          if (edge.relockStatus !== "supported") continue;
          matches.push({
            filter: "relock",
            romId: edge.romId,
            romName: nameOf(edge.romId),
            facts: [],
            sources: edge.relockSourceUrl
              ? [{ label: "relocking", url: edge.relockSourceUrl }]
              : [],
          });
        }
      }

      if (options.updatedWithinDays !== undefined) {
        const latest = edges
          .filter((edge) => edge.buildDate !== null)
          .reduce<Edge | null>(
            (best, edge) =>
              !best || edge.buildDate! > best.buildDate! ? edge : best,
            null,
          );
        if (latest) {
          const source = BUILD_SOURCES[latest.romId];
          matches.push({
            filter: "updated",
            romId: latest.romId,
            romName: nameOf(latest.romId),
            facts: [`build ${latest.buildDate}`],
            sources: source ? [{ label: "builds", url: source }] : [],
          });
        }
      }

      if (options.hardened) {
        for (const edge of edges) {
          const statement = HARDENED_ROMS[edge.romId];
          if (!statement || edge.relockStatus !== "supported") continue;
          matches.push({
            filter: "hardened",
            romId: edge.romId,
            romName: nameOf(edge.romId),
            facts: [],
            sources: [
              ...(edge.relockSourceUrl
                ? [{ label: "relocking", url: edge.relockSourceUrl }]
                : []),
              { label: "security updates", url: statement.patches.sourceUrl },
              {
                label: "exploit protections",
                url: statement.mitigations.sourceUrl,
              },
            ],
          });
        }
      }

      return matches;
    };

    const aliasMap = aliasesByDevice();
    const coverage = deviceCoverage();
    const provenance = registryByDevice();
    // A variant is supported by every ROM that builds its covering target, so
    // the list count matches the detail page.
    const chipsFor = (key: string): RomChip[] => {
      const chips = [...(chipsByDevice.get(key) ?? [])];
      for (const mainKey of coverage.mainsByVariant.get(key) ?? []) {
        for (const chip of chipsByDevice.get(mainKey) ?? []) {
          if (!chips.some((existing) => existing.id === chip.id)) {
            chips.push(chip);
          }
        }
      }
      return chips.sort((a, b) => bySortKey(a.name, b.name));
    };

    const devicesPage = rows.map((device) => {
      const key = deviceKey(device.vendor, device.codename);
      return {
        vendor: device.vendor,
        vendorName: vendorName(device.vendor),
        codename: device.codename,
        name: device.name,
        names: parseStringArray(device.names),
        aliases: aliasMap.get(key) ?? [],
        group: [
          device.codename,
          ...(coverage.variantsByMain.get(key) ?? []),
        ].sort(),
        roms: chipsFor(key),
        match: matchesFor(key),
        confidence: provenance.get(key)?.confidence ?? null,
      };
    });

    if (!directoryOrder) return devicesPage;

    devicesPage.sort(
      (a, b) =>
        Number(b.roms.length > 0) - Number(a.roms.length > 0) ||
        bySortKey(a.name ?? a.codename, b.name ?? b.codename) ||
        a.vendor.localeCompare(b.vendor) ||
        a.codename.localeCompare(b.codename),
    );
    return devicesPage.slice(
      offset,
      limit === undefined ? undefined : offset + limit,
    );
  }

  /** Backwards-compatible full-list lookup used by existing callers. */
  function listDevices(query?: string, vendor?: string): BrowseDevice[] {
    return listDevicesPage({ query, vendor });
  }

  // Resolve an incoming `(vendor, codename)` to its canonical device, following
  // one alias hop when the codename is an alternate.
  function resolveDevice(
    vendor: string,
    codename: string,
  ): { device: DeviceRow; aliases: string[] } | null {
    const aliasMap = aliasesByDevice();

    let device = findDevice(vendor, codename);
    if (!device) {
      const alias = db
        .select()
        .from(aliases)
        .where(
          and(
            eq(sql`lower(${aliases.vendor})`, vendor.toLowerCase()),
            eq(sql`lower(${aliases.alias})`, codename.toLowerCase()),
          ),
        )
        .get();
      if (alias) device = findDevice(alias.vendor, alias.codename);
    }
    if (!device) return null;

    const key = deviceKey(device.vendor, device.codename);
    return { device, aliases: aliasMap.get(key) ?? [] };
  }

  function getDevice(vendor: string, codename: string): DeviceDetail | null {
    const resolved = resolveDevice(vendor, codename);
    if (!resolved) return null;
    const { device, aliases: deviceAliases } = resolved;

    const names = romNames();
    const statuses = romStatuses();
    const direct = db
      .select()
      .from(romDevices)
      .where(
        and(
          eq(romDevices.vendor, device.vendor),
          eq(romDevices.codename, device.codename),
        ),
      )
      .all();

    // A variant is covered by another codename's builds (e.g. `sweetin` by
    // `sweet`); it inherits that target's ROMs. Coverage is a fact about the
    // build, sourced in `device_variants`, not inferred from one roster.
    const coverage = deviceCoverage();
    const key = deviceKey(device.vendor, device.codename);
    const mains = coverage.mainsByVariant.get(key) ?? [];
    const seenRoms = new Set(direct.map((edge) => edge.romId));
    const inherited: Array<{ edge: Edge; from: string }> = [];
    for (const mainKey of mains) {
      const [mainVendor, mainCodename] = mainKey.split("\0");
      const mainEdges = db
        .select()
        .from(romDevices)
        .where(
          and(
            eq(romDevices.vendor, mainVendor),
            eq(romDevices.codename, mainCodename),
          ),
        )
        .all();
      for (const edge of mainEdges) {
        if (seenRoms.has(edge.romId)) continue;
        seenRoms.add(edge.romId);
        inherited.push({ edge, from: mainCodename });
      }
    }

    const roms = [
      ...direct.map((edge) => toRomSupport(edge, names, statuses)),
      ...inherited.map(({ edge, from }) =>
        toRomSupport(edge, names, statuses, from),
      ),
    ].sort((a, b) => bySortKey(a.name, b.name));

    const provenance = registryByDevice().get(key);

    return {
      vendor: device.vendor,
      vendorName: vendorName(device.vendor),
      codename: device.codename,
      name: device.name,
      names: parseStringArray(device.names),
      aliases: deviceAliases,
      // Every codename a single build covers, including this one.
      group: [
        device.codename,
        ...(coverage.variantsByMain.get(key) ?? []),
      ].sort(),
      roms,
      bootloaderUnlock: parseBootloaderUnlock(device.bootloaderUnlock),
      vendorSupport: parseVendorSupport(device.vendorSupport),
      confidence: provenance?.confidence ?? null,
      sources: provenance?.sources ?? [],
    };
  }

  function buildRom(
    rom: RomRow,
    edges: Edge[],
    deviceByKey: Map<string, DeviceRow>,
    romCountByDevice: Map<string, number>,
    variantsByMain: Map<string, string[]>,
  ): RomDetail {
    // A pair the project explicitly marks unsupported is still a published
    // mapping, but it is not part of the ROM's current supported-device list.
    const currentEdges = edges.filter(
      (edge) => edge.lifecycleStatus !== "unsupported",
    );
    const devices: RomDetail["devices"] = [];
    const seen = new Set<string>();
    const add = (vendor: string, codename: string) => {
      const key = deviceKey(vendor, codename);
      if (seen.has(key)) return;
      seen.add(key);
      const device = deviceByKey.get(key);
      devices.push({
        vendor,
        codename,
        name: device?.name ?? null,
        romCount: romCountByDevice.get(key) ?? 0,
      });
    };

    // A build covers its target and every variant that target covers.
    for (const edge of currentEdges) {
      add(edge.vendor, edge.codename);
      for (const variant of variantsByMain.get(
        deviceKey(edge.vendor, edge.codename),
      ) ?? []) {
        add(edge.vendor, variant);
      }
    }
    devices.sort((a, b) =>
      sortKey(a.name ?? a.codename).localeCompare(
        sortKey(b.name ?? b.codename),
      ),
    );

    // Only the device a build targets reports the build's own metadata; a
    // variant inherits the build (and its date) through coverage. Count the
    // devices, so the number lines up with `deviceCount`.
    const dated = currentEdges.filter((edge) => edge.buildDate !== null);
    const newest = dated.reduce<string | null>(
      (best, edge) => (!best || edge.buildDate! > best ? edge.buildDate : best),
      null,
    );
    const covered = new Set<string>();
    for (const edge of dated) {
      const key = deviceKey(edge.vendor, edge.codename);
      covered.add(key);
      for (const variant of variantsByMain.get(key) ?? []) {
        covered.add(deviceKey(edge.vendor, variant));
      }
    }

    return {
      id: rom.id,
      name: rom.name,
      status: rom.status as RomStatus,
      tagline: rom.tagline,
      sourceUrl: rom.sourceUrl,
      rosterUpdatedAt: rom.rosterUpdatedAt,
      rosterUrl: rom.rosterUrl,
      sourceHealth: romSourceHealth(rom.sourceHealth),
      deviceCount: devices.length,
      devices,
      build: newest
        ? {
            newest,
            devicesWithBuild: covered.size,
            sourceUrl: BUILD_SOURCES[rom.id] ?? null,
          }
        : null,
    };
  }

  function indexes(): {
    deviceByKey: Map<string, DeviceRow>;
    romCountByDevice: Map<string, number>;
    edgesByRom: Map<string, Edge[]>;
    variantsByMain: Map<string, string[]>;
  } {
    const deviceRows = db.select().from(devices).all();
    const edges = db.select().from(romDevices).all();
    const coverage = deviceCoverage();

    const deviceByKey = new Map(
      deviceRows.map((d) => [deviceKey(d.vendor, d.codename), d]),
    );
    const edgesByRom = new Map<string, Edge[]>();
    const romsByDevice = new Map<string, Set<string>>();

    for (const edge of edges) {
      const key = deviceKey(edge.vendor, edge.codename);
      if (edge.lifecycleStatus !== "unsupported") {
        const roms = romsByDevice.get(key);
        if (roms) roms.add(edge.romId);
        else romsByDevice.set(key, new Set([edge.romId]));
      }
      const list = edgesByRom.get(edge.romId);
      if (list) list.push(edge);
      else edgesByRom.set(edge.romId, [edge]);
    }

    // A variant is supported by every ROM that builds its covering target.
    for (const [variantKey, mainKeys] of coverage.mainsByVariant) {
      const roms = romsByDevice.get(variantKey) ?? new Set<string>();
      for (const mainKey of mainKeys) {
        for (const id of romsByDevice.get(mainKey) ?? []) roms.add(id);
      }
      romsByDevice.set(variantKey, roms);
    }

    const romCountByDevice = new Map(
      [...romsByDevice].map(([key, roms]) => [key, roms.size]),
    );

    return {
      deviceByKey,
      romCountByDevice,
      edgesByRom,
      variantsByMain: coverage.variantsByMain,
    };
  }

  // The curated registry, independent of source coverage.
  function listRegistry(query?: string, vendor?: string): RegistryEntry[] {
    const needle = query?.trim().toLowerCase();
    const terms = needle ? searchTerms(needle) : [];
    const vendorId = vendor?.trim().toLowerCase();
    // "Supported" means the device has build data, directly or through a
    // covering target, not merely that it exists in the device catalogue.
    const supported = new Set(
      db
        .select({
          vendor: romDevices.vendor,
          codename: romDevices.codename,
          lifecycleStatus: romDevices.lifecycleStatus,
        })
        .from(romDevices)
        .all()
        .filter((row) => row.lifecycleStatus !== "unsupported")
        .map((row) => deviceKey(row.vendor, row.codename)),
    );
    for (const [variant, mains] of deviceCoverage().mainsByVariant) {
      if (mains.some((main) => supported.has(main))) supported.add(variant);
    }
    return db
      .select()
      .from(registry)
      .all()
      .map((row) => ({
        vendor: row.vendor,
        vendorName: vendorName(row.vendor),
        codename: row.codename,
        name: row.name,
        names: parseStringArray(row.names),
        supported: supported.has(deviceKey(row.vendor, row.codename)),
        confidence: row.confidence as RegistryEntry["confidence"],
        sources: parseStringArray(row.sources),
      }))
      .filter((entry) => !vendorId || entry.vendor === vendorId)
      .filter(
        (entry) =>
          terms.length === 0 ||
          terms.every((term) =>
            [
              entry.vendor,
              entry.vendorName,
              entry.codename,
              entry.name ?? "",
              ...entry.names,
            ].some((value) => value.toLowerCase().includes(term)),
          ),
      )
      .sort(
        (a, b) =>
          bySortKey(a.vendorName, b.vendorName) ||
          a.codename.localeCompare(b.codename),
      );
  }

  /**
   * Per-ROM device counts without the device lists. Mirrors `buildRom`: a
   * build covers its target and every variant that target covers.
   */
  /**
   * Per-ROM device counts, counting every variant a build covers. Shared by
   * `listRomSummaries` and search so the two cannot disagree.
   */
  function romDeviceCounts(): Map<string, number> {
    const variantsByMain = new Map<string, string[]>();
    for (const row of db.select().from(deviceVariants).all()) {
      const key = deviceKey(row.vendor, row.codename);
      const list = variantsByMain.get(key);
      if (list) list.push(row.variantCodename);
      else variantsByMain.set(key, [row.variantCodename]);
    }

    const devicesByRom = new Map<string, Set<string>>();
    const add = (romId: string, key: string) => {
      const set = devicesByRom.get(romId);
      if (set) set.add(key);
      else devicesByRom.set(romId, new Set([key]));
    };
    for (const edge of db.select().from(romDevices).all()) {
      if (edge.lifecycleStatus === "unsupported") continue;
      const vendor = edge.vendor;
      const codename = edge.codename;
      add(edge.romId, deviceKey(vendor, codename));
      for (const variant of variantsByMain.get(deviceKey(vendor, codename)) ??
        []) {
        add(edge.romId, deviceKey(vendor, variant));
      }
    }

    return new Map(
      [...devicesByRom].map(([romId, devices]) => [romId, devices.size]),
    );
  }

  /**
   * Per-ROM device counts without the device lists. Mirrors `buildRom`: a
   * build covers its target and every variant that target covers.
   */
  function listRomSummaries(): RomSummary[] {
    const counts = romDeviceCounts();
    return db
      .select()
      .from(roms)
      .all()
      .map((rom) => ({
        id: rom.id,
        name: rom.name,
        status: rom.status as RomStatus,
        deviceCount: counts.get(rom.id) ?? 0,
      }))
      .sort(
        (a, b) => b.deviceCount - a.deviceCount || bySortKey(a.name, b.name),
      );
  }

  function listRoms(): RomDetail[] {
    const { deviceByKey, romCountByDevice, edgesByRom, variantsByMain } =
      indexes();
    return db
      .select()
      .from(roms)
      .all()
      .map((rom) =>
        buildRom(
          rom,
          edgesByRom.get(rom.id) ?? [],
          deviceByKey,
          romCountByDevice,
          variantsByMain,
        ),
      )
      .sort(
        (a, b) => b.deviceCount - a.deviceCount || bySortKey(a.name, b.name),
      );
  }

  function search(query: string): SearchResponse {
    const q = query.trim();
    if (!q) {
      return {
        devices: [],
        brands: [],
        roms: [],
        totals: { devices: 0, brands: 0, roms: 0 },
      };
    }

    const terms = searchTerms(q);
    const matches = (value: string) => {
      const lower = value.toLowerCase();
      return terms.every((term) => lower.includes(term));
    };

    const deviceResults = listDevicesPage({
      query: q,
      sort: "roms",
      limit: 200,
    })
      .sort(
        (a, b) =>
          b.roms.length - a.roms.length ||
          bySortKey(a.name ?? a.codename, b.name ?? b.codename) ||
          a.vendor.localeCompare(b.vendor) ||
          a.codename.localeCompare(b.codename),
      )
      .slice(0, 20);
    const deviceTotal = countDevices({ query: q });

    const vendorCounts = listBrands().filter((brand) =>
      matches(`${brand.vendor} ${brand.vendorName}`),
    );
    const brandTotal = vendorCounts.length;
    const brands: BrandSummary[] = vendorCounts
      .toSorted(
        (a, b) =>
          b.withRoms - a.withRoms ||
          b.deviceCount - a.deviceCount ||
          bySortKey(a.vendorName, b.vendorName),
      )
      .slice(0, 10);

    const deviceCountByRom = romDeviceCounts();

    // ROMs also match by supported device names/codenames.
    const haystackByRom = new Map<string, string>();
    for (const row of db
      .select({
        romId: romDevices.romId,
        name: devices.name,
        names: devices.names,
        codename: devices.codename,
        lifecycleStatus: romDevices.lifecycleStatus,
      })
      .from(romDevices)
      .innerJoin(
        devices,
        and(
          eq(romDevices.vendor, devices.vendor),
          eq(romDevices.codename, devices.codename),
        ),
      )
      .all()) {
      if (row.lifecycleStatus === "unsupported") continue;
      const current = haystackByRom.get(row.romId) ?? "";
      haystackByRom.set(
        row.romId,
        `${current} ${row.name ?? ""} ${row.names ?? ""} ${row.codename}`.toLowerCase(),
      );
    }

    const romMatches: RomSummary[] = db
      .select()
      .from(roms)
      .all()
      .filter((rom) =>
        matches(`${rom.name} ${haystackByRom.get(rom.id) ?? ""}`),
      )
      .map((rom) => ({
        id: rom.id,
        name: rom.name,
        status: rom.status as RomStatus,
        deviceCount: deviceCountByRom.get(rom.id) ?? 0,
      }));
    const romTotal = romMatches.length;
    const matchedRoms = romMatches
      .toSorted(
        (a, b) => b.deviceCount - a.deviceCount || bySortKey(a.name, b.name),
      )
      .slice(0, 20);

    return {
      devices: deviceResults,
      brands,
      roms: matchedRoms,
      totals: {
        devices: deviceTotal,
        brands: brandTotal,
        roms: romTotal,
      },
    };
  }

  function getRom(id: string): RomDetail | null {
    const rom = db
      .select()
      .from(roms)
      .where(sql`lower(${roms.id}) = ${id.toLowerCase()}`)
      .get();
    if (!rom) return null;

    const { deviceByKey, romCountByDevice, variantsByMain } = indexes();
    const edges = db
      .select()
      .from(romDevices)
      .where(eq(romDevices.romId, rom.id))
      .all();

    return buildRom(rom, edges, deviceByKey, romCountByDevice, variantsByMain);
  }

  /** Every device with a vendor-stated support end, for the JSON export. */
  function listVendorSupport(): VendorSupportRecord[] {
    return db
      .select()
      .from(devices)
      .where(isNotNull(devices.vendorSupport))
      .all()
      .flatMap((device) => {
        const support = parseVendorSupport(device.vendorSupport);
        return support
          ? [{ vendor: device.vendor, codename: device.codename, ...support }]
          : [];
      })
      .sort(
        (a, b) =>
          a.vendor.localeCompare(b.vendor) ||
          a.codename.localeCompare(b.codename),
      );
  }

  function listMappings(): Mapping[] {
    const names = romNames();
    const deviceByKey = new Map(
      db
        .select()
        .from(devices)
        .all()
        .map((device) => [deviceKey(device.vendor, device.codename), device]),
    );

    return db
      .select()
      .from(romDevices)
      .orderBy(
        asc(romDevices.vendor),
        asc(romDevices.codename),
        asc(romDevices.romId),
      )
      .all()
      .map((edge) => {
        const device = deviceByKey.get(deviceKey(edge.vendor, edge.codename));
        return {
          vendor: edge.vendor,
          vendorName: vendorName(edge.vendor),
          codename: edge.codename,
          deviceName: device?.name ?? null,
          romId: edge.romId,
          romName: names.get(edge.romId) ?? edge.romId,
          referenceUrl: edge.referenceUrl,
          referenceKind: asReferenceKind(edge.referenceKind),
          reportedCodename: edge.reportedCodename,
          build: buildInfo(edge),
          buildKind: asBuildKind(edge.buildKind),
          lifecycle: lifecycleInfo(edge),
          relock: relockInfo(edge),
          verifiedBoot: verifiedBootInfo(edge),
        };
      });
  }

  function listVariants(): DeviceVariant[] {
    return db
      .select()
      .from(deviceVariants)
      .orderBy(
        asc(deviceVariants.vendor),
        asc(deviceVariants.codename),
        asc(deviceVariants.variantCodename),
      )
      .all()
      .map((row) => ({
        vendor: row.vendor,
        codename: row.codename,
        variantCodename: row.variantCodename,
        source: row.source,
        evidence: row.evidence,
      }));
  }

  interface CurrentSupportQuery {
    limit?: number;
    offset?: number;
    /** Only devices with a pair that documents relocking. */
    relock?: "supported";
    /** Only devices with a pair that documents hardening. */
    hardened?: boolean;
  }

  function currentSupportWhere(options: CurrentSupportQuery) {
    const filters = [];
    if (options.relock === "supported") {
      filters.push(
        sql`exists (select 1 from rom_devices r where r.vendor = ${devices.vendor} and r.codename = ${devices.codename} and r.relock_status = 'supported')`,
      );
    }
    if (options.hardened) {
      const romIds = Object.keys(HARDENED_ROMS);
      if (romIds.length > 0) {
        filters.push(
          sql`exists (select 1 from rom_devices r where r.vendor = ${devices.vendor} and r.codename = ${devices.codename} and r.relock_status = 'supported' and r.rom_id in (${sql.join(
            romIds.map((id) => sql`${id}`),
            sql`, `,
          )}))`,
        );
      } else {
        filters.push(sql`0`);
      }
    }
    return and(
      eq(roms.status, "active"),
      sql`${romDevices.buildDate} >= date('now', '-90 days')`,
      ...filters,
    );
  }

  /**
   * Devices with the widest current support: distinct active projects that
   * report a build for the device in the last 90 days. A device with many
   * dormant ports does not outrank one several projects still build for.
   * The filters narrow which devices qualify; the count still ranks by total
   * current support.
   */
  function listCurrentSupportDevices(
    options: CurrentSupportQuery = {},
  ): CurrentSupportDevice[] {
    const limit = Math.min(Math.max(1, Math.trunc(options.limit ?? 6)), 200);
    const offset = Math.max(0, Math.trunc(options.offset ?? 0));
    const current = sql<number>`count(distinct ${romDevices.romId})`.as(
      "current_support",
    );
    const rows = db
      .select({
        vendor: devices.vendor,
        codename: devices.codename,
        name: devices.name,
        current,
      })
      .from(devices)
      .innerJoin(
        romDevices,
        and(
          eq(romDevices.vendor, devices.vendor),
          eq(romDevices.codename, devices.codename),
        ),
      )
      .innerJoin(roms, eq(roms.id, romDevices.romId))
      .where(currentSupportWhere(options))
      .groupBy(devices.vendor, devices.codename, devices.name)
      .orderBy(
        desc(current),
        asc(sql`lower(coalesce(${devices.name}, ${devices.codename}))`),
      )
      .limit(limit)
      .offset(offset)
      .all();

    return rows.map((row) => ({
      vendor: row.vendor,
      vendorName: vendorName(row.vendor),
      codename: row.codename,
      name: row.name,
      romCount: Number(row.current),
    }));
  }

  function countCurrentSupportDevices(
    options: CurrentSupportQuery = {},
  ): number {
    const row = db
      .select({
        count: sql<number>`count(distinct ${devices.vendor} || char(0) || ${devices.codename})`,
      })
      .from(devices)
      .innerJoin(
        romDevices,
        and(
          eq(romDevices.vendor, devices.vendor),
          eq(romDevices.codename, devices.codename),
        ),
      )
      .innerJoin(roms, eq(roms.id, romDevices.romId))
      .where(currentSupportWhere(options))
      .get();
    return Number(row?.count ?? 0);
  }

  /**
   * Devices ordered by documented support facts: hardening first, then build
   * recency, then relocking. A project only supplies a fact when it publishes
   * it; a zero means none of the device's current projects documents it.
   */
  function supportRankingWhere() {
    return and(
      eq(roms.status, "active"),
      sql`${romDevices.buildDate} >= date('now', '-90 days')`,
    );
  }

  function hardenedProjectFilter() {
    const romIds = Object.keys(HARDENED_ROMS);
    return romIds.length > 0
      ? sql`${romDevices.romId} in (${sql.join(
          romIds.map((id) => sql`${id}`),
          sql`, `,
        )})`
      : sql`0`;
  }

  function listSupportRankingDevices(
    options: {
      limit?: number;
      offset?: number;
    } = {},
  ): SupportRankingDevice[] {
    const limit = Math.min(Math.max(1, Math.trunc(options.limit ?? 20)), 200);
    const offset = Math.max(0, Math.trunc(options.offset ?? 0));
    const hardened = hardenedProjectFilter();
    const updated30 = sql<number>`count(distinct case when ${romDevices.buildDate} >= date('now', '-30 days') then ${romDevices.romId} end)`;
    const updated90 = sql<number>`count(distinct ${romDevices.romId})`;
    const hardenedCount = sql<number>`count(distinct case when ${hardened} and ${romDevices.relockStatus} = 'supported' then ${romDevices.romId} end)`;
    const relock = sql<number>`count(distinct case when ${romDevices.relockStatus} = 'supported' then ${romDevices.romId} end)`;
    const latestPatch = sql<string | null>`max(${romDevices.securityPatch})`;
    const newestBuild = sql<string | null>`max(${romDevices.buildDate})`;
    const rows = db
      .select({
        vendor: devices.vendor,
        codename: devices.codename,
        name: devices.name,
        updated30,
        updated90,
        hardened: hardenedCount,
        relock,
        latestPatch,
        newestBuild,
      })
      .from(devices)
      .innerJoin(
        romDevices,
        and(
          eq(romDevices.vendor, devices.vendor),
          eq(romDevices.codename, devices.codename),
        ),
      )
      .innerJoin(roms, eq(roms.id, romDevices.romId))
      .where(supportRankingWhere())
      .groupBy(devices.vendor, devices.codename, devices.name)
      .orderBy(
        desc(hardenedCount),
        desc(updated30),
        desc(updated90),
        desc(relock),
        desc(latestPatch),
        desc(newestBuild),
        asc(sql`lower(coalesce(${devices.name}, ${devices.codename}))`),
      )
      .limit(limit)
      .offset(offset)
      .all();

    return rows.map((row) => ({
      vendor: row.vendor,
      vendorName: vendorName(row.vendor),
      codename: row.codename,
      name: row.name,
      updated30: Number(row.updated30),
      updated90: Number(row.updated90),
      hardened: Number(row.hardened),
      relock: Number(row.relock),
      latestPatch: row.latestPatch,
      newestBuild: row.newestBuild,
    }));
  }

  function countSupportRankingDevices(): number {
    const row = db
      .select({
        count: sql<number>`count(distinct ${devices.vendor} || char(0) || ${devices.codename})`,
      })
      .from(devices)
      .innerJoin(
        romDevices,
        and(
          eq(romDevices.vendor, devices.vendor),
          eq(romDevices.codename, devices.codename),
        ),
      )
      .innerJoin(roms, eq(roms.id, romDevices.romId))
      .where(supportRankingWhere())
      .get();
    return Number(row?.count ?? 0);
  }

  /**
   * One row per device with the newest build date any project reports for it.
   * The home page uses it as the freshness signal: a static support list cannot
   * answer "is this still maintained?".
   */
  function listRecentBuilds(limit = 6): RecentBuild[] {
    const cap = Math.min(Math.max(1, Math.trunc(limit)), 50);
    const newest = db
      .select({
        vendor: romDevices.vendor,
        codename: romDevices.codename,
        buildDate: sql<string>`max(${romDevices.buildDate})`.as(
          "newest_build_date",
        ),
      })
      .from(romDevices)
      .where(isNotNull(romDevices.buildDate))
      .groupBy(romDevices.vendor, romDevices.codename)
      .as("newest_builds");

    const rows = db
      .select({
        romId: romDevices.romId,
        romName: roms.name,
        vendor: romDevices.vendor,
        codename: romDevices.codename,
        deviceName: devices.name,
        buildDate: romDevices.buildDate,
        securityPatch: romDevices.securityPatch,
      })
      .from(romDevices)
      .innerJoin(
        newest,
        and(
          eq(romDevices.vendor, newest.vendor),
          eq(romDevices.codename, newest.codename),
          eq(romDevices.buildDate, newest.buildDate),
        ),
      )
      .innerJoin(roms, eq(roms.id, romDevices.romId))
      .innerJoin(
        devices,
        and(
          eq(devices.vendor, romDevices.vendor),
          eq(devices.codename, romDevices.codename),
        ),
      )
      .orderBy(desc(romDevices.buildDate), asc(roms.name))
      // Ties on the newest date can put several ROMs on one device; keep room
      // to dedupe by device before taking the requested count.
      .limit(cap * 4)
      .all();

    const seen = new Set<string>();
    const recent: RecentBuild[] = [];
    for (const row of rows) {
      if (row.buildDate === null) continue;
      const key = `${row.vendor}/${row.codename}`;
      if (seen.has(key)) continue;
      seen.add(key);
      recent.push({
        romId: row.romId,
        romName: row.romName,
        vendor: row.vendor,
        vendorName: vendorName(row.vendor),
        codename: row.codename,
        deviceName: row.deviceName,
        buildDate: row.buildDate,
        securityPatch: row.securityPatch,
      });
      if (recent.length === cap) break;
    }
    return recent;
  }

  function getSummary(): Summary {
    const brands = listBrands();
    const romCount = Number(
      db
        .select({ count: sql<number>`count(*)` })
        .from(roms)
        .get()?.count ?? 0,
    );
    const coveredRomCount = Number(
      db
        .select({ count: sql<number>`count(distinct ${romDevices.romId})` })
        .from(romDevices)
        .where(
          sql`coalesce(${romDevices.lifecycleStatus}, '') != 'unsupported'`,
        )
        .get()?.count ?? 0,
    );
    // Only covered devices can lead the list, so load that slice instead of
    // the whole 9k catalogue. One device per brand keeps the sample from
    // collapsing into whatever vendor has the largest single support matrix.
    const seenVendors = new Set<string>();
    const topDevices = listDevicesPage({ hasRoms: true })
      .sort(
        (a, b) =>
          b.roms.length - a.roms.length ||
          bySortKey(a.name ?? a.codename, b.name ?? b.codename),
      )
      .filter((device) => {
        if (seenVendors.has(device.vendor)) return false;
        seenVendors.add(device.vendor);
        return true;
      })
      .slice(0, 6);

    return {
      deviceCount: brands.reduce((sum, brand) => sum + brand.deviceCount, 0),
      brandCount: brands.length,
      romCount,
      coveredRomCount,
      topDevices,
    };
  }

  interface OptionsQuery {
    query?: string;
    vendor?: string;
    rom?: string;
    relock?: "supported";
    updatedWithinDays?: number;
    patchWithinDays?: number;
    hardened?: boolean;
    sort?: "build" | "device" | "rom";
    limit?: number;
    offset?: number;
  }

  /**
   * Every device–ROM option, including the ones a device inherits from a
   * sibling build target. The catalogue is small enough to build this in
   * memory: the alternative is a variant-aware SQL union that repeats the
   * coverage rules already kept here.
   */
  function allDeviceOptions(): DeviceOption[] {
    const names = romNames();
    const romById = new Map(
      db
        .select()
        .from(roms)
        .all()
        .map((rom) => [rom.id, rom]),
    );
    const edgesByDevice = new Map<string, Edge[]>();
    for (const edge of db.select().from(romDevices).all()) {
      const key = deviceKey(edge.vendor, edge.codename);
      const list = edgesByDevice.get(key);
      if (list) list.push(edge);
      else edgesByDevice.set(key, [edge]);
    }
    const coverage = deviceCoverage();
    const all: DeviceOption[] = [];

    for (const device of db.select().from(devices).all()) {
      const key = deviceKey(device.vendor, device.codename);
      const direct = edgesByDevice.get(key) ?? [];
      const seen = new Set(direct.map((edge) => edge.romId));
      const pairs: Array<{ edge: Edge; from: string | null }> = direct.map(
        (edge) => ({ edge, from: null }),
      );
      for (const mainKey of coverage.mainsByVariant.get(key) ?? []) {
        const [mainVendor, mainCodename] = mainKey.split("\0");
        for (const edge of edgesByDevice.get(
          deviceKey(mainVendor, mainCodename),
        ) ?? []) {
          if (seen.has(edge.romId)) continue;
          seen.add(edge.romId);
          pairs.push({ edge, from: mainCodename });
        }
      }

      for (const { edge, from } of pairs) {
        const rom = romById.get(edge.romId);
        if (!rom) continue;
        const relock = relockInfo(edge);
        all.push({
          vendor: device.vendor,
          vendorName: vendorName(device.vendor),
          codename: device.codename,
          name: device.name,
          romId: rom.id,
          romName: names.get(rom.id) ?? rom.name,
          romStatus: rom.status as RomStatus,
          build: buildInfo(edge),
          buildKind: asBuildKind(edge.buildKind),
          lifecycle: lifecycleInfo(edge),
          relock,
          verifiedBoot: verifiedBootInfo(edge),
          inheritedFrom: from,
          referenceUrl: edge.referenceUrl,
          hardened:
            edge.relockStatus === "supported" &&
            HARDENED_ROMS[rom.id] !== undefined,
          hardening: HARDENED_ROMS[rom.id] ?? null,
        });
      }
    }
    return all;
  }

  function isoDaysAgo(days: number): string {
    return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  }

  function filterOptions(options: OptionsQuery): DeviceOption[] {
    const terms = options.query?.trim() ? searchTerms(options.query) : [];
    const updatedCutoff =
      options.updatedWithinDays === undefined
        ? null
        : isoDaysAgo(Math.max(1, Math.trunc(options.updatedWithinDays)));
    const patchCutoff =
      options.patchWithinDays === undefined
        ? null
        : isoDaysAgo(Math.max(1, Math.trunc(options.patchWithinDays)));

    return allDeviceOptions().filter((option) => {
      if (
        options.vendor &&
        option.vendor.toLowerCase() !== options.vendor.toLowerCase()
      ) {
        return false;
      }
      if (options.rom && option.romId !== options.rom) return false;
      if (
        options.relock === "supported" &&
        option.relock?.status !== "supported"
      ) {
        return false;
      }
      if (options.hardened && !option.hardened) return false;
      if (
        updatedCutoff &&
        (!option.build?.date || option.build.date < updatedCutoff)
      ) {
        return false;
      }
      if (
        patchCutoff &&
        (!option.build?.securityPatch ||
          option.build.securityPatch < patchCutoff)
      ) {
        return false;
      }
      if (terms.length > 0) {
        const haystack =
          `${option.vendorName} ${option.name ?? ""} ${option.codename} ${option.romName}`.toLowerCase();
        if (!terms.every((term) => haystack.includes(term))) return false;
      }
      return true;
    });
  }

  function sortOptions(
    options: DeviceOption[],
    sort: OptionsQuery["sort"] = "build",
  ): DeviceOption[] {
    return options.toSorted((a, b) => {
      if (sort === "device") {
        return (
          bySortKey(a.name ?? a.codename, b.name ?? b.codename) ||
          bySortKey(a.vendorName, b.vendorName) ||
          bySortKey(a.romName, b.romName)
        );
      }
      if (sort === "rom") {
        return (
          bySortKey(a.romName, b.romName) ||
          bySortKey(a.name ?? a.codename, b.name ?? b.codename)
        );
      }
      return (
        (b.build?.date ?? "").localeCompare(a.build?.date ?? "") ||
        bySortKey(a.name ?? a.codename, b.name ?? b.codename) ||
        bySortKey(a.romName, b.romName)
      );
    });
  }

  function listOptionsPage(options: OptionsQuery = {}): {
    options: DeviceOption[];
    total: number;
  } {
    const sorted = sortOptions(filterOptions(options), options.sort);
    const limit = Math.min(Math.max(1, options.limit ?? 50), 200);
    const offset = Math.max(0, options.offset ?? 0);
    return {
      options: sorted.slice(offset, offset + limit),
      total: sorted.length,
    };
  }

  function getMeta(): Meta {
    const values = Object.fromEntries(
      db
        .select()
        .from(meta)
        .all()
        .map((row) => [row.key, row.value]),
    );

    return {
      generatedAt: values.generatedAt ?? "",
      contentHash: values.contentHash ?? "",
    };
  }

  return {
    listDevices,
    listDevicesPage,
    countDevices,
    letterCounts,
    listBrands,
    listBootloaderPolicies,
    listBootloaderUnlocks,
    getBootloaderPolicy,
    getDevice,
    listRegistry,
    listRomSummaries,
    listRoms,
    getRom,
    getSummary,
    listRecentBuilds,
    listCurrentSupportDevices,
    countCurrentSupportDevices,
    listSupportRankingDevices,
    countSupportRankingDevices,
    listOptionsPage,
    search,
    listMappings,
    listVendorSupport,
    listVariants,
    getMeta,
    close: () => sqlite.close(),
  };
}
