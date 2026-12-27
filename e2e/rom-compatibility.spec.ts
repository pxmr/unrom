import { expect, test } from "@playwright/test";

test("the compatibility index lists device and ROM options", async ({
  page,
}) => {
  await page.goto("/rom-compatibility");

  await expect(
    page.getByRole("heading", {
      name: "Custom ROM compatibility checker",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByRole("status").first()).toContainText("options");

  const rows = page.locator("main ul.index-frame > li");
  await expect(rows.first()).toBeVisible();
  await expect(rows).not.toHaveCount(0);
  // A row is an option: a device and a ROM, each with its own page.
  await expect(rows.first().locator('a[href^="/devices/"]')).toBeVisible();
  await expect(rows.first().locator('a[href^="/roms/"]')).toBeVisible();
});

test("the hardened filter narrows the list to documented options", async ({
  page,
}) => {
  await page.goto("/rom-compatibility?hardened=1");

  const rows = page.locator("main ul.index-frame > li");
  await expect(rows.first()).toContainText("GrapheneOS");
  await expect(rows.first()).toContainText("hardened");
  await expect(rows.first()).toContainText("relocking");
  await expect(rows.filter({ hasText: "AXP.OS" })).not.toHaveCount(0);
  await expect(page.getByRole("status").first()).toContainText("33 options");
  // A filtered view is not canonical.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
});

test("search narrows the options and keeps the filters", async ({ page }) => {
  await page.goto("/rom-compatibility?hardened=1");

  await page.getByLabel("Search device, codename or ROM").fill("pixel 8");
  await page.getByLabel("Search device, codename or ROM").press("Enter");

  await expect(page).toHaveURL(/\/rom-compatibility\?.*q=pixel\+8/);
  await expect(page).toHaveURL(/hardened=1/);
  const rows = page.locator("main ul.index-frame > li");
  await expect(rows.first()).toContainText("Pixel 8");
});

test("the sort links reorder the options", async ({ page }) => {
  await page.goto("/rom-compatibility");
  const first = page.locator("main ul.index-frame > li a[href^='/devices/']");
  const byBuild = await first.first().innerText();

  await page.getByRole("link", { name: "Device", exact: true }).click();
  await expect(page).toHaveURL(/sort=device/);
  await expect(
    page.getByRole("link", { name: "Device", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  expect(await first.first().innerText()).not.toBe(byBuild);
});

test("the pager keeps the filters", async ({ page }) => {
  await page.goto("/rom-compatibility");

  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("status").first()).toContainText("51–100");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
});
