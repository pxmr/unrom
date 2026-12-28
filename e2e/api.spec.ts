import { expect, test } from "@playwright/test";

// The dataset is immutable per deployment, so every reader endpoint should be
// cacheable and revalidate with the same validators.
const CACHED_PATHS = [
  "/api/meta",
  "/api/summary",
  "/api/brands",
  "/api/search?q=pixel",
  "/api/devices?limit=1",
  "/api/bootloader-policies",
  "/api/roms/summary",
  "/api/builds/recent",
  "/api/devices/current-support",
];

test("dataset endpoints carry cache validators", async ({ request }) => {
  for (const path of CACHED_PATHS) {
    const response = await request.get(path);
    expect(response.ok(), path).toBe(true);
    expect(response.headers()["cache-control"], path).toContain("public");
    expect(response.headers()["etag"], path).toBeTruthy();
    expect(response.headers()["last-modified"], path).toBeTruthy();
  }
});

test("bootloader policies expose vendor provenance", async ({ request }) => {
  type Policy = {
    vendor: string;
    status: string;
    sourceUrl: string;
    verifiedAt: string;
  };

  const response = await request.get("/api/bootloader-policies/fairphone");
  expect(response.ok()).toBe(true);
  const policy = (await response.json()) as Policy;
  expect(policy.vendor).toBe("fairphone");
  expect(policy.status).toBe("supported");
  expect(policy.sourceUrl).toMatch(/^https:/);
  expect(policy.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  expect(
    (await request.get("/api/bootloader-policies/no-such-vendor")).status(),
  ).toBe(404);
});

test("device lists expose their total to browsers", async ({ request }) => {
  const response = await request.get("/api/devices?limit=1");

  expect(response.headers()["x-total-count"]).toBeTruthy();
  expect(
    response.headers()["access-control-expose-headers"]?.toLowerCase(),
  ).toContain("x-total-count");
});

test("sort=name overrides coverage-first on directory pages", async ({
  request,
}) => {
  type Device = { name: string | null; codename: string };
  const response = await request.get("/api/devices?vendor=amazon&all=true");
  const devices = (await response.json()) as Device[];
  const key = (device: Device) =>
    (device.name ?? device.codename).toLowerCase();
  const expected = devices.toSorted((a, b) =>
    key(a) < key(b)
      ? -1
      : key(a) > key(b)
        ? 1
        : a.codename.localeCompare(b.codename),
  )[0];

  const first = (
    (await (
      await request.get("/api/devices?vendor=amazon&sort=name&limit=1")
    ).json()) as Device[]
  )[0];
  expect(first.codename).toBe(expected.codename);
});

test("sort=name puts letter-led names first", async ({ request }) => {
  type Device = { name: string | null; codename: string };
  const devices = (await (
    await request.get("/api/devices?sort=name&limit=5")
  ).json()) as Device[];
  expect(devices[0].name ?? devices[0].codename).toMatch(/^[A-Za-z]/);
});

test("sort=roms orders devices by ROM count", async ({ request }) => {
  type Device = { roms: unknown[] };
  const devices = (await (
    await request.get("/api/devices?sort=roms&limit=10")
  ).json()) as Device[];
  const counts = devices.map((device) => device.roms.length);
  expect(counts).toEqual(counts.toSorted((a, b) => b - a));
});

test("recent builds are one per device, newest first", async ({ request }) => {
  type Build = {
    vendor: string;
    codename: string;
    romId: string;
    buildDate: string;
  };
  const response = await request.get("/api/builds/recent?limit=10");
  expect(response.ok()).toBe(true);
  const builds = (await response.json()) as Build[];
  expect(builds.length).toBeGreaterThan(0);

  const devices = builds.map((build) => `${build.vendor}/${build.codename}`);
  expect(new Set(devices).size).toBe(devices.length);

  const dates = builds.map((build) => build.buildDate);
  expect(dates).toEqual(dates.toSorted().reverse());
  for (const build of builds) {
    expect(build.romId).toBeTruthy();
    expect(build.buildDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }

  expect((await request.get("/api/builds/recent?limit=0")).status()).toBe(400);
});

test("current support counts active recent builds", async ({ request }) => {
  type Device = { vendor: string; codename: string; romCount: number };
  const response = await request.get("/api/devices/current-support?limit=10");
  expect(response.ok()).toBe(true);
  const devices = (await response.json()) as Device[];
  expect(devices.length).toBeGreaterThan(0);

  const counts = devices.map((device) => device.romCount);
  expect(counts).toEqual(counts.toSorted((a, b) => b - a));
  for (const device of devices) expect(device.romCount).toBeGreaterThan(0);

  const keys = devices.map((device) => `${device.vendor}/${device.codename}`);
  expect(new Set(keys).size).toBe(keys.length);

  expect(
    (await request.get("/api/devices/current-support?limit=0")).status(),
  ).toBe(400);
});

test("openapi documents the options endpoint", async ({ request }) => {
  type Doc = {
    paths: Record<string, unknown>;
    components: { schemas: Record<string, unknown> };
  };
  const doc = (await (await request.get("/api/openapi.json")).json()) as Doc;
  expect(doc.paths["/api/options"]).toBeTruthy();
  expect(doc.components.schemas.DeviceOption).toBeTruthy();
  expect(doc.components.schemas.BuildKind).toBeTruthy();
});

test("an unofficial build keeps its label through the API", async ({
  request,
}) => {
  type Device = {
    roms: { id: string; buildKind: string }[];
  };
  const device = (await (
    await request.get("/api/devices/xiaomi/lancelot")
  ).json()) as Device;
  expect(
    device.roms.find((rom) => rom.id === "projectpixelage")?.buildKind,
  ).toBe("unofficial");
  expect(device.roms.find((rom) => rom.id === "lineageos")?.buildKind).toBe(
    "unknown",
  );
});

test("exports stream with cache validators and HEAD support", async ({
  request,
}) => {
  for (const path of ["/api/export/json", "/api/export/sqlite"]) {
    const response = await request.get(path);
    expect(response.ok(), path).toBe(true);
    const headers = response.headers();
    expect(headers["cache-control"], path).toContain("public");
    expect(headers["etag"], path).toBeTruthy();
    expect(headers["last-modified"], path).toBeTruthy();

    const head = await request.head(path);
    expect(head.status(), path).toBe(200);
    expect(head.headers()["etag"], path).toBe(headers["etag"]);
    expect(head.headers()["last-modified"], path).toBe(
      headers["last-modified"],
    );

    const conditional = await request.get(path, {
      headers: { "If-None-Match": headers["etag"]! },
    });
    expect(conditional.status(), path).toBe(304);
  }
});

test("the JSON export carries vendor support dates", async ({ request }) => {
  type Export = {
    vendorSupport: {
      vendor: string;
      codename: string;
      endsAt: string;
    }[];
  };
  const body = (await (await request.get("/api/export/json")).json()) as Export;
  expect(Array.isArray(body.vendorSupport)).toBe(true);
  expect(
    body.vendorSupport.find(
      (row) => row.vendor === "fairphone" && row.codename === "FP5",
    )?.endsAt,
  ).toBe("2031-09-14");
});

test("a pair exposes the project's install guide when it has one", async ({
  request,
}) => {
  type Device = {
    roms: {
      id: string;
      installUrl: string | null;
      projectInstallUrl: string | null;
    }[];
  };
  const device = (await (
    await request.get("/api/devices/google/cheetah")
  ).json()) as Device;
  expect(device.roms.find((rom) => rom.id === "lineageos")?.installUrl).toBe(
    "https://wiki.lineageos.org/devices/cheetah/install",
  );
  const graphene = device.roms.find((rom) => rom.id === "grapheneos");
  expect(graphene?.installUrl).toBeNull();
  expect(graphene?.projectInstallUrl).toBe("https://grapheneos.org/install/");
});

test("a device exposes the vendor's support end only when it is stated", async ({
  request,
}) => {
  type Device = {
    vendorSupport: {
      endsAt: string;
      sourceUrl: string;
      checkedAt: string;
    } | null;
  };
  const fairphone = (await (
    await request.get("/api/devices/fairphone/FP5")
  ).json()) as Device;
  expect(fairphone.vendorSupport?.endsAt).toBe("2031-09-14");
  expect(fairphone.vendorSupport?.sourceUrl).toContain("fairphone.com");

  const pixel = (await (
    await request.get("/api/devices/google/cheetah")
  ).json()) as Device;
  expect(pixel.vendorSupport).toBeNull();
});

test("a ROM reports when its sources were last reached", async ({
  request,
}) => {
  type Rom = {
    sourceHealth: {
      file: string;
      lastSuccessAt: string | null;
      lastError: string | null;
    }[];
  };
  const rom = (await (await request.get("/api/roms/grapheneos")).json()) as Rom;
  expect(rom.sourceHealth.length).toBeGreaterThan(0);
  expect(rom.sourceHealth[0]?.file).toContain("grapheneos");
  expect(rom.sourceHealth[0]?.lastSuccessAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  expect(rom.sourceHealth[0]?.lastError).toBeNull();

  // A tracked project with no fetcher has no record rather than a fake one.
  const aokp = (await (await request.get("/api/roms/aokp")).json()) as Rom;
  expect(aokp.sourceHealth).toEqual([]);
});
