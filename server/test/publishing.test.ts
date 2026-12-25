import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";
import { buildDatabase } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import {
  buildRecord,
  createParser,
  isCitation,
  normalizeBuildKind,
  selectors,
} from "../src/sources/adapter.ts";

test("reference gate rejects non-citation URLs", () => {
  for (const url of [
    "https://t.me/somegroup",
    "https://telegram.me/somegroup",
    "https://discord.gg/invite",
    "https://example.com/build/rom.zip",
    "https://github.com/CherishOS/releases/download/poco-x6pro",
    "https://www.pling.com/p/1234567/",
    "#",
    "not a url",
    null,
  ]) {
    assert.equal(isCitation(url), false, `${url} should not be a citation`);
  }

  for (const url of [
    "https://evolution-x.org/device/stone",
    "https://xdaforums.com/t/rom-some-device.123/",
    "https://wiki.lineageos.org/devices/stone/",
  ]) {
    assert.equal(isCitation(url), true, `${url} should be a citation`);
  }
});

test("shared raw references fall through to the reference page", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referenceUrl: ["thread", "source"],
    referencePage: "https://example.com/{codename}",
  });

  const records = parse(
    JSON.stringify([
      { codename: "shared-a", thread: "https://example.com/one" },
      { codename: "shared-b", thread: "https://example.com/one" },
      { codename: "unique", thread: "https://xdaforums.com/t/unique.1/" },
      { codename: "contact", thread: "https://t.me/group" },
      {
        codename: "fallback",
        thread: "https://t.me/group",
        source: "https://example.com/pinned/fallback",
      },
    ]),
  );

  const byCodename = new Map(
    records.map((record) => [record.codename, record.referenceUrl]),
  );
  assert.equal(byCodename.get("shared-a"), "https://example.com/shared-a");
  assert.equal(byCodename.get("shared-b"), "https://example.com/shared-b");
  assert.equal(byCodename.get("unique"), "https://xdaforums.com/t/unique.1/");
  assert.equal(byCodename.get("contact"), "https://example.com/contact");
  assert.equal(
    byCodename.get("fallback"),
    "https://example.com/pinned/fallback",
  );
});

test("a reference path that maps over a list keeps one citation per device", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referenceUrl: ["bases[].thread"],
    referencePage: "https://example.com/{codename}",
  });

  const records = parse(
    JSON.stringify([
      {
        codename: "own",
        bases: [
          { thread: "https://xdaforums.com/t/own.1/" },
          { thread: "https://xdaforums.com/t/legacy.9/" },
        ],
      },
      {
        codename: "other",
        bases: [
          { thread: "https://xdaforums.com/t/other.2/" },
          { thread: "https://xdaforums.com/t/legacy.9/" },
        ],
      },
      {
        codename: "shared-only",
        bases: [
          { thread: "https://xdaforums.com/t/legacy.9/" },
          { thread: "https://xdaforums.com/t/legacy.9/" },
        ],
      },
    ]),
  );

  const byCodename = new Map(
    records.map((record) => [record.codename, record.referenceUrl]),
  );
  // The device's own thread wins; a legacy thread shared by two devices is
  // not device-specific, and a joined pair is never published as a citation.
  assert.equal(byCodename.get("own"), "https://xdaforums.com/t/own.1/");
  assert.equal(byCodename.get("other"), "https://xdaforums.com/t/other.2/");
  assert.equal(
    byCodename.get("shared-only"),
    "https://example.com/shared-only",
  );
});

test("built references are marked derived, published ones observed", () => {
  const template = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referencePage: "https://example.com/devices/{codename}",
  });
  const [derived] = template(JSON.stringify([{ codename: "alpha" }]));
  assert.equal(derived.referenceUrl, "https://example.com/devices/alpha");
  assert.equal(derived.referenceKind, "derived");

  const published = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referenceUrl: ["thread"],
    referencePage: "https://example.com/devices/{codename}",
  });
  const [observed] = published(
    JSON.stringify([{ codename: "beta", thread: "https://example.com/beta" }]),
  );
  assert.equal(observed.referenceUrl, "https://example.com/beta");
  assert.equal(observed.referenceKind, "observed");
});

test("a claim with neither a citation nor a build is not published", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        // Dead derived citation, no build date: nothing left to check.
        buildRecord({
          romId: "r1",
          romName: "R1",
          codename: "deadpool",
          referenceUrl: "https://example.com/deadpool",
          referenceKind: "derived",
        }),
        // Dead derived citation, but the build date still proves a build.
        buildRecord({
          romId: "r2",
          romName: "R2",
          codename: "olivewood",
          referenceUrl: "https://example.com/olivewood",
          referenceKind: "derived",
          buildDate: "2022-01-26",
        }),
        // An observed citation confirmed dead is dropped too.
        buildRecord({
          romId: "r4",
          romName: "R4",
          codename: "omega",
          referenceUrl: "https://example.com/omega",
          referenceKind: "observed",
        }),
        // An observed citation still alive stays evidence.
        buildRecord({
          romId: "r3",
          romName: "R3",
          codename: "alpha",
          referenceUrl: "https://example.com/alpha",
          referenceKind: "observed",
        }),
      ],
      dbPath,
      [],
      new Set([
        "https://example.com/deadpool",
        "https://example.com/olivewood",
        "https://example.com/omega",
      ]),
    );

    const db = new Database(dbPath, { readonly: true });
    const row = (romId: string) =>
      db
        .prepare(
          "select reference_url url, reference_kind kind, build_date date from rom_devices where rom_id = ?",
        )
        .get(romId) as
        { url: string | null; kind: string; date: string | null } | undefined;

    assert.equal(row("r1"), undefined);
    assert.equal(row("r4"), undefined);
    assert.deepEqual(row("r2"), {
      url: null,
      kind: "derived",
      date: "2022-01-26",
    });
    assert.deepEqual(row("r3"), {
      url: "https://example.com/alpha",
      kind: "observed",
      date: null,
    });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a claim kept alive by a relock statement survives a dead citation", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "r1",
          romName: "R1",
          codename: "relockonly",
          referenceUrl: "https://example.com/relockonly",
          referenceKind: "derived",
          relock: {
            status: "supported",
            summary: "the project says this device can be relocked",
            sourceUrl: "https://example.com/statement",
            verifiedAt: "2026-11-15",
          },
        }),
      ],
      dbPath,
      [],
      new Set(["https://example.com/relockonly"]),
    );

    const db = new Database(dbPath, { readonly: true });
    const row = db
      .prepare(
        "select reference_url url from rom_devices where rom_id = ? and codename = ?",
      )
      .get("r1", "relockonly") as { url: string | null } | undefined;
    assert.deepEqual(row, { url: null });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a blocked host drops its derived citations, not observed ones", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "r1",
          romName: "R1",
          codename: "phone",
          referenceUrl: "https://axpos.example/devices/phone/",
          referenceKind: "derived",
          buildDate: "2026-01-01",
        }),
        buildRecord({
          romId: "r2",
          romName: "R2",
          codename: "tablet",
          referenceUrl: "https://axpos.example/tablet",
          referenceKind: "observed",
        }),
        buildRecord({
          romId: "r3",
          romName: "R3",
          codename: "watch",
          referenceUrl: "https://dev.axpos.example/watch",
          referenceKind: "derived",
          buildDate: "2026-01-01",
        }),
        buildRecord({
          romId: "r4",
          romName: "R4",
          codename: "tv",
          referenceUrl: "https://live.example/tv",
          referenceKind: "derived",
        }),
      ],
      dbPath,
      [],
      new Set(),
      undefined,
      [
        {
          host: "axpos.example",
          added: "2026-11-26",
          reason: "domain does not resolve",
        },
      ],
    );

    const db = new Database(dbPath, { readonly: true });
    const row = (romId: string) =>
      db
        .prepare(
          "select reference_url url, reference_kind kind from rom_devices where rom_id = ?",
        )
        .get(romId) as { url: string | null; kind: string };

    assert.deepEqual(row("r1"), { url: null, kind: "derived" });
    assert.deepEqual(row("r2"), {
      url: "https://axpos.example/tablet",
      kind: "observed",
    });
    assert.deepEqual(row("r3"), { url: null, kind: "derived" });
    assert.deepEqual(row("r4"), {
      url: "https://live.example/tv",
      kind: "derived",
    });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("build metadata follows the newest entry for a device", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    buildDate: ["timestamp"],
    securityPatch: ["os_patch_level"],
  });

  const records = parse(
    JSON.stringify([
      // Two builds for one device: the newer one describes it.
      {
        codename: "sunfish",
        timestamp: "2025-01-02T00:00:00Z",
        os_patch_level: "2024-12-01",
      },
      {
        codename: "sunfish",
        timestamp: "2026-04-05T00:00:00Z",
        os_patch_level: "2026-03-01",
      },
      // Unix seconds, as crDroid and Lunaris publish them.
      {
        codename: "redfin",
        timestamp: 1794674758,
        os_patch_level: "2026-11-01",
      },
    ]),
  );

  const line = (codename: string) =>
    records.find((record) => record.codename === codename);
  assert.equal(records.length, 2);
  assert.equal(line("sunfish")?.buildDate, "2026-04-05");
  assert.equal(line("sunfish")?.securityPatch, "2026-03-01");
  assert.equal(line("redfin")?.buildDate, "2026-11-14");
  assert.equal(line("redfin")?.securityPatch, "2026-11-01");
});

test("a roster entry with no build names the device without claiming support", async () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "crdroid",
          romName: "crDroid",
          codename: "infiniti",
          name: "OnePlus 15",
          brand: "OnePlus",
        }),
        // PixelOS lists the OnePlus 15 without a build.
        buildRecord({
          romId: "pixelos",
          romName: "PixelOS",
          codename: "infiniti",
          name: "OnePlus 15",
          brand: "OnePlus",
          hasBuild: false,
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const device = api.getDevice("oneplus", "infiniti");
    assert.ok(device);
    assert.deepEqual(
      device.roms.map((rom) => rom.id),
      ["crdroid"],
      "a buildless roster entry is not support",
    );
    assert.deepEqual(
      device.sources,
      ["crdroid", "pixelos"],
      "its name still backs the curated entry",
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an edge publishes the newest build a source lists", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "sunfish",
          buildDate: "2026-01-01",
          securityPatch: "2025-12-01",
          androidVersion: "15",
        }),
        // A second roster for the same ROM (markdown and site index) can be
        // older; the newest build wins and its patch level and Android version
        // travel with it.
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "sunfish",
          buildDate: "2026-06-01",
          securityPatch: "2026-05-01",
          androidVersion: "16",
        }),
        // An older build's metadata must not be attached to a newer date.
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "redfin",
          buildDate: "2026-06-01",
        }),
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "redfin",
          buildDate: "2025-01-01",
          securityPatch: "2024-12-01",
          androidVersion: "14",
        }),
      ],
      dbPath,
    );

    const db = new Database(dbPath, { readonly: true });
    const row = (codename: string) =>
      db
        .prepare(
          "select build_date date, security_patch patch, android_version version from rom_devices where rom_id = 'test' and codename = ?",
        )
        .get(codename) as {
        date: string | null;
        patch: string | null;
        version: string | null;
      };
    assert.deepEqual(row("sunfish"), {
      date: "2026-06-01",
      patch: "2026-05-01",
      version: "16",
    });
    assert.deepEqual(row("redfin"), {
      date: "2026-06-01",
      patch: null,
      version: null,
    });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a ROM summarises how current its builds are", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "sunfish",
          buildDate: "2026-06-01",
          securityPatch: "2026-05-01",
        }),
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "redfin",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const rom = api.getRom("grapheneos");
    assert.equal(rom?.deviceCount, 2);
    assert.equal(rom?.sourceUrl, "https://github.com/GrapheneOS");
    assert.deepEqual(rom?.build, {
      newest: "2026-06-01",
      devicesWithBuild: 1,
      sourceUrl: "https://grapheneos.org/releases",
    });

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a device carries the vendor's stated support end", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "FP5",
          name: "Fairphone 5",
          brand: "Fairphone",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "cheetah",
          name: "Pixel 7 Pro",
          brand: "Google",
        }),
      ],
      dbPath,
      [],
      new Set(),
      undefined,
      [],
      [],
      {
        fetchedAt: "2026-11-30T12:00:00.000Z",
        source: "https://endoflife.date",
        products: {
          fairphone: [
            {
              label: "Fairphone 5",
              eol: "2031-09-14",
              link: "https://support.fairphone.com/5",
            },
          ],
          google: [
            {
              label: "Pixel 7 Pro",
              eol: "2027-10-01",
              link: "https://en.wikipedia.org/wiki/Pixel_7",
            },
          ],
        },
      },
    );
    const api = createApi(dbPath);

    assert.deepEqual(api.getDevice("fairphone", "FP5")?.vendorSupport, {
      endsAt: "2031-09-14",
      sourceUrl: "https://support.fairphone.com/5",
      checkedAt: "2026-11-30",
    });
    // A date cited only by Wikipedia is not published as a vendor statement.
    assert.equal(api.getDevice("google", "cheetah")?.vendorSupport, null);

    // The JSON export carries the same fact without a per-device request.
    assert.deepEqual(api.listVendorSupport(), [
      {
        vendor: "fairphone",
        codename: "FP5",
        endsAt: "2031-09-14",
        sourceUrl: "https://support.fairphone.com/5",
        checkedAt: "2026-11-30",
      },
    ]);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a ROM carries when its sources were last reached", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
      ],
      dbPath,
      [],
      new Set(),
      undefined,
      [],
      [
        {
          id: "grapheneos",
          file: "grapheneos.json",
          lastSuccessAt: "2026-11-29T12:45:08.322Z",
          lastError: null,
        },
        {
          id: "grapheneos",
          file: "grapheneos-old.json",
          lastSuccessAt: null,
          lastError: "HTTP 503",
        },
      ],
    );
    const api = createApi(dbPath);

    const graphene = api.getRom("grapheneos");
    assert.deepEqual(
      graphene?.sourceHealth.map((source) => source.file),
      ["grapheneos-old.json", "grapheneos.json"],
    );
    assert.equal(graphene?.sourceHealth[0]?.lastError, "HTTP 503");
    assert.equal(
      graphene?.sourceHealth[1]?.lastSuccessAt,
      "2026-11-29T12:45:08.322Z",
    );
    // No fetchable source is an empty record, not a missing field.
    assert.deepEqual(api.getRom("lineageos")?.sourceHealth, []);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("only the source's own word makes a build official or unofficial", () => {
  assert.equal(normalizeBuildKind("Official"), "official");
  assert.equal(normalizeBuildKind("UNOFFICIAL"), "unofficial");
  // A build flavour or channel is not an official/unofficial statement.
  assert.equal(normalizeBuildKind("Gapps"), "unknown");
  assert.equal(normalizeBuildKind("RELEASE"), "unknown");
  assert.equal(normalizeBuildKind(undefined), "unknown");
});
