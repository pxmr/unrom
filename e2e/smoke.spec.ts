import { expect, test } from "@playwright/test";

// The two product jobs on every engine. The full suite stays on Chromium; this
// catches an engine-specific rendering or script failure before release.
test("the home page opens both jobs", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.locator("header").getByRole("link", { name: "Find your device" }),
  ).toHaveAttribute("href", "/devices");
  await expect(
    page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Most supported devices" }),
  ).toHaveAttribute("href", "/choose-device");
});

test("the analytics script is pinned with SRI and CORS", async ({ page }) => {
  await page.goto("/");

  const script = page.locator(
    'script[src="https://stats.unrom.com/script.js"]',
  );
  await expect(script).toHaveAttribute("integrity", /^sha384-/);
  await expect(script).toHaveAttribute("crossorigin", "anonymous");
});

test("a device page renders its ROM result list", async ({ page }) => {
  await page.goto("/devices/google/cheetah");

  await expect(
    page.getByRole("heading", {
      name: "Pixel 7 Pro custom ROMs",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page
      .locator('main li[id^="rom-"]')
      .filter({ hasText: "GrapheneOS" })
      .first(),
  ).toBeVisible();
});

test("the support ranking lists combinations", async ({ page }) => {
  await page.goto("/choose-device");

  await expect(
    page.getByRole("heading", {
      name: "Best devices for custom ROM support",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Devices with documented support" }),
  ).toBeVisible();
});
