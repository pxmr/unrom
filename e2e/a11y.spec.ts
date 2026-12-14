import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

// The full devices directory (900+ rows) takes axe well past the default.
test.describe.configure({ timeout: 90_000 });

// WCAG success criteria only; axe's "best-practice" heuristics (e.g. landmark
// region rules) are not failures.
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

function analyze(page: Page) {
  return new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
}

async function openMegaMenu(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const browse = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Browse", exact: true });

  // Hydration may land after the first pointer move; retry the hover.
  await expect(async () => {
    await browse.hover();
    await expect(page.locator("#mega-menu")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });

  // Axe must sample the settled panel: the 150 ms fade-in blends the text
  // colour with the background, which trips the contrast rule mid-animation.
  await page
    .locator("#mega-menu .mega-panel")
    .evaluate((panel) =>
      Promise.all(
        panel
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      ),
    );
}

const PATHS = [
  "/",
  "/browse",
  "/brands",
  "/device-groups",
  "/device-groups/hardened",
  "/rom-compatibility",
  "/choose-device",
  "/choose-device?view=all",
  "/methodology",
  "/install",
  "/devices",
  "/devices/xiaomi",
  "/roms",
  "/devices/lenovo/A6020",
  "/devices/huawei/madrid",
  "/devices/google/cheetah",
  "/devices/google/cheetah/grapheneos",
  "/roms/pixelos",
];

for (const path of PATHS) {
  test(`no accessibility violations: ${path}`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await analyze(page);
    expect(violations).toEqual([]);
  });
}

test("open mega menu has no accessibility violations", async ({ page }) => {
  await openMegaMenu(page);
  const { violations } = await analyze(page);
  expect(violations).toEqual([]);
});

// The palette changes contrast, so the light-theme pass says nothing about the
// dark theme. A dark system preference is what a first visit uses before the
// theme control is touched.
const DARK_PATHS = [
  "/",
  "/devices/xiaomi",
  "/choose-device",
  "/devices/google/cheetah/grapheneos",
];

test.describe("dark theme", () => {
  for (const path of DARK_PATHS) {
    test(`no accessibility violations in dark: ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: "dark" });
      await page.goto(path);
      await expect(page.locator("html")).toHaveClass(/dark/);
      const { violations } = await analyze(page);
      expect(violations).toEqual([]);
    });
  }

  test("the open mega menu has no accessibility violations", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openMegaMenu(page);
    await expect(page.locator("html")).toHaveClass(/dark/);
    const { violations } = await analyze(page);
    expect(violations).toEqual([]);
  });
});

test("404 page has no accessibility violations", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  const { violations } = await analyze(page);
  expect(violations).toEqual([]);
});

test("the mobile menu sheet has no accessibility violations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();

  const { violations } = await analyze(page);
  expect(violations).toEqual([]);
});

test("the device directory has no accessibility violations", async ({
  page,
}) => {
  await page.goto("/devices?q=pixel");
  await expect(
    page.getByRole("combobox", { name: "Search devices" }),
  ).toBeVisible();

  const { violations } = await analyze(page);
  expect(violations).toEqual([]);
});
