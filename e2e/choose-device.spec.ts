import { expect, test, type APIRequestContext } from "@playwright/test";

interface RankedDevice {
  vendor: string;
  codename: string;
  name: string | null;
  updated30: number;
  updated90: number;
  hardened: number;
  relock: number;
}

interface Option {
  vendor: string;
  codename: string;
  name: string | null;
  vendorName: string;
  romId: string;
  romName: string;
  build: { date: string | null; securityPatch: string | null } | null;
  hardened: boolean;
  relock: { status: string } | null;
  verifiedBoot: { status: string } | null;
}

const byQuality = (a: Option, b: Option): number =>
  (b.build?.date ?? "").localeCompare(a.build?.date ?? "") ||
  (b.build?.securityPatch ?? "").localeCompare(a.build?.securityPatch ?? "") ||
  (a.name ?? a.codename).localeCompare(b.name ?? b.codename) ||
  a.romName.localeCompare(b.romName);

async function options(request: APIRequestContext, query: string) {
  const response = await request.get(`/api/options?limit=200&${query}`);
  return (await response.json()) as Option[];
}

async function allRanked(request: APIRequestContext) {
  const all: RankedDevice[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let offset = 0; all.length < total; offset += 200) {
    const response = await request.get(
      `/api/devices/support-ranking?limit=200&offset=${offset}`,
    );
    total = Number(response.headers()["x-total-count"] ?? 0);
    const page = (await response.json()) as RankedDevice[];
    all.push(...page);
    if (page.length === 0) break;
  }
  return all;
}

test("choose a device opens on the relocking pairs", async ({
  page,
  request,
}) => {
  // Relocking is the only property required by default, so the opening list is
  // every pair whose project documents relocking after installation.
  const relock = (await options(request, "relock=supported")).sort(byQuality);
  expect(relock.length).toBeGreaterThan(0);
  // The page lists hardened devices first, then relock-only ones, each by
  // recency: the first card is the first hardened pair, or the first relock-only
  // pair when nothing is hardened.
  const hardened = (await options(request, "hardened=true")).sort(byQuality);
  const top = hardened[0] ?? relock.find((option) => !option.hardened)!;

  await page.goto("/choose-device");

  await expect(
    page.getByRole("heading", {
      name: "Best devices for custom ROM support",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Devices with a current build, ordered by documented hardening, then bootloader relocking and recent builds.",
    ),
  ).toBeVisible();

  const key = (option: Option) => `${option.vendor}/${option.codename}`;
  const deviceCount = new Set(relock.map(key)).size;

  const list = page.getByRole("list", {
    name: "Devices with documented support",
  });
  await expect(list.locator("> li:visible")).toHaveCount(deviceCount);
  await expect(list.locator("> li ul > li:visible")).toHaveCount(relock.length);

  const first = list.locator("> li:visible").first();
  await expect(first).toContainText(top.name ?? "");
  await expect(
    first.locator(`a[href="/devices/${top.vendor}/${top.codename}"]`),
  ).toBeVisible();
  await expect(
    first.locator(
      `a[href="/devices/${top.vendor}/${top.codename}/${top.romId}"]`,
    ),
  ).toBeVisible();
  // The visible facts and date must be in the link's accessible name, not
  // hidden by a short aria-label.
  await expect(
    page.getByRole("link", { name: /relocking.*updated/i }).first(),
  ).toBeVisible();

  // No device table on the default view: the card list is the answer.
  await expect(page.locator("main table")).toHaveCount(0);
});

test("a device name that already carries its brand is not branded twice", async ({
  page,
}) => {
  await page.goto("/choose-device");

  // The default requires relocking only, which already lists relock-only pairs
  // such as the Fairphone.
  //
  // The source name is "The Fairphone (Gen. 6)"; the card must not prepend
  // the vendor and read "Fairphone The Fairphone (Gen. 6)".
  await expect(
    page.getByRole("link", { name: "The Fairphone (Gen. 6)", exact: true }),
  ).toBeVisible();
});

test("property pills require every selected property", async ({
  page,
  request,
}) => {
  const relock = (await options(request, "relock=supported")).sort(byQuality);
  const hardened = (await options(request, "hardened=true")).sort(byQuality);
  const key = (option: Option) => `${option.vendor}/${option.codename}`;
  const deviceCount = (subset: Option[]) => new Set(subset.map(key)).size;
  const withBoot = (subset: Option[]) =>
    subset.filter((option) => option.verifiedBoot?.status === "supported");

  await page.goto("/choose-device");

  const list = page.getByRole("list", {
    name: "Devices with documented support",
  });
  const pill = (name: string) =>
    page.getByRole("button", { name, exact: true });

  // Relocking is the only property required on open.
  await expect(pill("Relocking")).toHaveAttribute("aria-pressed", "true");
  await expect(pill("Security patches")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(pill("Mitigations")).toHaveAttribute("aria-pressed", "false");
  await expect(pill("Verified boot")).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("button", {
      name: /^(Relocking|Verified boot|Security patches|Mitigations)$/,
    }),
  ).toHaveCount(4);
  await expect(list.locator("> li:visible")).toHaveCount(deviceCount(relock));
  await expect(list.locator("> li ul > li:visible")).toHaveCount(relock.length);
  await expect(page.getByRole("status")).toHaveText(
    `${deviceCount(relock)} devices.`,
  );

  // Requiring the two hardening properties on top leaves the hardened options:
  // a pair carries both bits only through its hardening claim, so an OR
  // reading would have kept the relock-only pairs.
  await pill("Security patches").click();
  await pill("Mitigations").click();
  await expect(list.locator("> li:visible")).toHaveCount(deviceCount(hardened));
  await expect(list.locator("> li ul > li:visible")).toHaveCount(
    hardened.length,
  );

  // Verified boot is an independent fact: requiring it narrows the hardened
  // options instead of being implied by them.
  await pill("Verified boot").click();
  const hardenedWithBoot = withBoot(hardened);
  expect(hardenedWithBoot.length).toBeGreaterThan(0);
  await expect(list.locator("> li:visible")).toHaveCount(
    deviceCount(hardenedWithBoot),
  );
  await expect(list.locator("> li ul > li:visible")).toHaveCount(
    hardenedWithBoot.length,
  );

  // In-place state: no URL parameter, no reset control.
  await expect(page).toHaveURL(/\/choose-device$/);
  await expect(page.getByRole("button", { name: "Show all" })).toHaveCount(0);
});

test("the full comparison keeps the three documented-support tiers", async ({
  page,
  request,
}) => {
  const all = await allRanked(request);
  const firstRelockOnly = all.find(
    (device) => device.hardened === 0 && device.relock > 0,
  );
  const firstRest = all.find(
    (device) => device.hardened === 0 && device.relock === 0,
  );

  await page.goto("/choose-device?view=all");

  await expect(
    page.getByRole("group", { name: "Filter by documented property" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Hardened support", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Bootloader relocking", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Other current support", level: 2 }),
  ).toBeVisible();

  const tables = page.locator("main table");
  await expect(tables).toHaveCount(3);
  for (let index = 0; index < 3; index += 1) {
    await expect(
      tables
        .nth(index)
        .getByRole("columnheader", { name: "Hardened", exact: true }),
    ).toHaveCount(0);
  }
  await expect(
    tables.first().getByRole("columnheader", { name: /Relocking/ }),
  ).toBeVisible();
  await expect(
    page.getByText(/a zero or dash means no current project documents it/i),
  ).toBeVisible();

  if (firstRelockOnly) {
    await expect(tables.nth(1).locator("tbody tr").first()).toContainText(
      firstRelockOnly.name ?? firstRelockOnly.codename,
    );
  }
  if (firstRest) {
    await expect(tables.nth(2).locator("tbody tr").first()).toContainText(
      firstRest.name ?? firstRest.codename,
    );
  }

  // The comparison is a secondary view, not a second indexable page.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://unrom.com/choose-device",
  );
  await expect(
    page.getByRole("link", { name: "Back to the best combinations" }),
  ).toHaveAttribute("href", "/choose-device");
});

test("stale page and filter parameters return to the clean view", async ({
  page,
}) => {
  await page.goto("/choose-device?page=2");
  await expect(page).toHaveURL(/\/choose-device$/);

  await page.goto("/choose-device?filter=hardened");
  await expect(page).toHaveURL(/\/choose-device$/);

  await page.goto("/choose-device?view=all&page=2");
  await expect(page).toHaveURL(/\/choose-device\?view=all$/);
  await expect(
    page.getByRole("heading", { name: "Hardened support", level: 2 }),
  ).toBeVisible();
});

test("the ranking text is at least 14px", async ({ page }) => {
  for (const path of ["/choose-device", "/choose-device?view=all"]) {
    for (const viewport of [
      { width: 1440, height: 1000 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(path);

      const small = await page.evaluate(() => {
        const out: string[] = [];
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );
        const seen = new Set<Element>();
        let node: Node | null;
        while ((node = walker.nextNode())) {
          const text = node.textContent?.trim();
          const el = node.parentElement;
          if (!text || !el || seen.has(el)) continue;
          seen.add(el);
          const style = getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden")
            continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (parseFloat(style.fontSize) < 14) {
            out.push(`${style.fontSize}: ${text.slice(0, 40)}`);
          }
        }
        return out;
      });

      expect(small, `${path} at ${viewport.width}px`).toEqual([]);
    }
  }
});

test("the pair list keeps a stable height while scrolling", async ({
  page,
}) => {
  await page.goto("/choose-device");
  const list = page.getByRole("list", {
    name: "Devices with documented support",
  });
  const before = await list.evaluate(
    (element) => element.getBoundingClientRect().height,
  );
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(100);
  const after = await list.evaluate(
    (element) => element.getBoundingClientRect().height,
  );
  expect(after).toBe(before);
});

test("the API orders by hardened, then recency, then relock", async ({
  request,
}) => {
  const ranked = (await (
    await request.get("/api/devices/support-ranking?limit=200")
  ).json()) as RankedDevice[];
  expect(ranked.length).toBeGreaterThan(1);

  const firstWithoutHardening = ranked.findIndex(
    (device) => device.hardened === 0,
  );
  if (firstWithoutHardening > 0) {
    for (const device of ranked.slice(0, firstWithoutHardening)) {
      expect(device.hardened).toBeGreaterThan(0);
    }
  }

  // Strict lexicographic order: each key only breaks the previous key's tie.
  const keys = ["hardened", "updated30", "updated90", "relock"] as const;
  for (let index = 1; index < ranked.length; index += 1) {
    const before = ranked[index - 1];
    const after = ranked[index];
    for (const key of keys) {
      if (before[key] > after[key]) break;
      if (before[key] < after[key]) {
        throw new Error(
          `${key} out of order at ${index}: ${before[key]} < ${after[key]}`,
        );
      }
    }
  }
});
