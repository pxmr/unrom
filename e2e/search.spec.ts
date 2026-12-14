import { expect, test } from "@playwright/test";

// The hero field is not a search of its own: it is the way into the device
// directory, whose field is the one search.

const HERO_SEARCH = { name: "Search devices", exact: true };

test("the hero field is a link into the device directory", async ({ page }) => {
  await page.goto("/");

  const field = page.locator(".hero-panel").getByRole("link", HERO_SEARCH);
  await expect(field).toHaveAttribute("href", "/devices");

  await field.click();
  await page.waitForURL("**/devices");
  await expect(
    page.getByRole("combobox", { name: "Search devices" }),
  ).toBeVisible();
});

test("the directory finds a device by an alternate codename", async ({
  page,
}) => {
  await page.goto("/devices?q=sweetin");

  await expect(
    page.getByRole("link", { name: /Redmi Note 10 Pro/ }).first(),
  ).toBeVisible();
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("the hero field still reaches the directory", async ({ page }) => {
    await page.goto("/");

    await page.locator(".hero-panel").getByRole("link", HERO_SEARCH).click();
    await page.waitForURL("**/devices");
  });
});
