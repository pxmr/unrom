import { expect, test } from "@playwright/test";

const CONTENT_PAGES = [
  {
    path: "/best-custom-roms",
    title:
      "Best custom ROMs in 2026: active projects and how to choose | unrom",
    h1: "Best custom ROMs in 2026",
  },
  {
    path: "/best-custom-roms-for-privacy",
    title:
      "Best custom ROMs for privacy and security: documented facts | unrom",
    h1: "Best custom ROMs for privacy and security",
  },
  {
    path: "/custom-roms-with-relockable-bootloader",
    title:
      "Custom ROMs with relockable bootloaders: documented devices | unrom",
    h1: "Custom ROMs with relockable bootloaders",
  },
  {
    path: "/best-custom-roms-for-old-phones",
    title: "Best custom ROMs for old phones: how to check support | unrom",
    h1: "Custom ROMs for old phones",
  },
  {
    path: "/best-custom-roms-for-tablets",
    title: "Custom ROMs for tablets: supported devices and ROMs | unrom",
    h1: "Custom ROMs for tablets",
  },
  {
    path: "/compare/lineageos-vs-crdroid",
    title:
      "LineageOS vs crDroid: supported devices and documented facts | unrom",
    h1: "LineageOS vs crDroid",
  },
  {
    path: "/compare/grapheneos-vs-calyxos",
    title:
      "GrapheneOS vs CalyxOS: supported devices and documented facts | unrom",
    h1: "GrapheneOS vs CalyxOS",
  },
  {
    path: "/compare/lineageos-vs-pixel-experience",
    title:
      "LineageOS vs Pixel Experience: supported devices and status | unrom",
    h1: "LineageOS vs Pixel Experience",
  },
];

for (const pageInfo of CONTENT_PAGES) {
  test(`content page is complete: ${pageInfo.path}`, async ({ page }) => {
    const response = await page.goto(pageInfo.path);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(pageInfo.title);
    await expect(
      page.getByRole("heading", {
        name: pageInfo.h1,
        level: 1,
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://unrom.com${pageInfo.path}`,
    );

    const scripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(scripts.length).toBeGreaterThan(0);
    for (const script of scripts) {
      expect(() => JSON.parse(script)).not.toThrow();
    }

    await expect(page.getByText(/Data checked/).first()).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Frequently asked questions",
        level: 2,
      }),
    ).toBeVisible();
    expect(await page.locator('a[href^="/roms/"]').count()).toBeGreaterThan(0);
    expect(await page.locator('a[href^="/devices/"]').count()).toBeGreaterThan(
      0,
    );
  });
}

test("an invalid comparison slug returns 404", async ({ page }) => {
  const response = await page.goto("/compare/not-a-pair");
  expect(response?.status()).toBe(404);
});

test("a device page has an answer block, FAQ and install guides", async ({
  page,
}) => {
  await page.goto("/devices/google/cheetah");

  await expect(
    page.getByRole("heading", { name: "Pixel 7 Pro custom ROMs", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText(/\d+ custom ROMs? for Google Pixel 7 Pro/).first(),
  ).toBeVisible();
  await expect(page.getByText(/Newest build \d/).first()).toBeVisible();
  await expect(page.getByText(/Data checked \d/).first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Frequently asked questions" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "How to choose a ROM for Pixel 7 Pro",
    }),
  ).toBeVisible();

  const install = page
    .getByRole("link", { name: /install guide for/i })
    .first();
  await expect(install).toBeVisible();
  await expect(install).toHaveAttribute("href", /^https?:\/\//);
});

test("a zero-ROM device page explains the gap and stays noindex", async ({
  page,
}) => {
  const response = await page.goto("/devices/huawei/madrid");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(
    "Does Huawei Y6 (2019) support custom ROMs? | unrom",
  );
  await expect(
    page.getByRole("heading", {
      name: "Huawei Y6 (2019) custom ROMs",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      /unrom has no listed custom ROM matches for Huawei Y6 \(2019\) \(madrid\) yet/,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Frequently asked questions" }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
});

test("the compatibility page has answer-first copy and FAQ", async ({
  page,
}) => {
  await page.goto("/rom-compatibility");
  await expect(page).toHaveTitle(
    "Custom ROM compatibility checker: which ROMs work with which devices | unrom",
  );
  await expect(
    page.getByRole("heading", {
      name: "Custom ROM compatibility checker",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "How to use the compatibility checker",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Frequently asked questions",
    }),
  ).toBeVisible();
  await expect(
    page.locator('main a[href="/methodology"]').first(),
  ).toBeVisible();
});

test("the devices directory links the other discovery surfaces", async ({
  page,
}) => {
  await page.goto("/devices");
  await expect(
    page.getByRole("heading", {
      name: "Find custom ROMs for your device",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "How to find your device" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Custom ROM compatibility checker",
    }),
  ).toHaveAttribute("href", "/rom-compatibility");
});

test("the device-choice page explains limits and shows FAQ", async ({
  page,
}) => {
  await page.goto("/choose-device?view=all");
  await expect(
    page.getByRole("heading", {
      name: "Best devices for custom ROM support",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/Support here means a current project publishes a build/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Frequently asked questions" }),
  ).toBeVisible();
  await expect(
    page.getByText(/price, hardware, camera or availability data/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Hardened support", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Bootloader relocking", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Other current support", level: 2 }),
  ).toBeVisible();
});

test("a ROM page summarises status, devices, install scope and FAQ", async ({
  page,
}) => {
  await page.goto("/roms/lineageos");
  await expect(
    page.getByRole("heading", {
      name: "LineageOS supported devices",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "LineageOS at a glance",
      level: 2,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Supported devices", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Status and freshness", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "How to install", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Frequently asked questions" }),
  ).toBeVisible();
  await expect(page.getByText(/Data checked/).first()).toBeVisible();
});

test("a brand page summarises coverage and links discovery pages", async ({
  page,
}) => {
  await page.goto("/devices/xiaomi");
  await expect(
    page.getByRole("heading", { name: "About Xiaomi custom ROM support" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Xiaomi devices are tracked/).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "How do I find custom ROMs for a Xiaomi model?",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Compatibility checker", exact: true }),
  ).toHaveAttribute("href", "/rom-compatibility");
});

test("brands, install and home carry the new intro and FAQ content", async ({
  page,
}) => {
  await page.goto("/brands");
  await expect(
    page.getByRole("heading", { name: "Brands with custom ROM coverage" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "compatibility checker" }),
  ).toHaveAttribute("href", "/rom-compatibility");

  await page.goto("/install");
  await expect(
    page.getByRole("heading", { name: "Frequently asked questions" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Why does unrom not host ROM downloads?",
    }),
  ).toBeVisible();

  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Check custom ROM compatibility" }),
  ).toHaveAttribute("href", "/rom-compatibility");
});
