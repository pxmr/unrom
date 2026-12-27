import { expect, test } from "@playwright/test";

test("a device page shows the support facts for each ROM", async ({ page }) => {
  await page.goto("/devices/google/cheetah");

  await expect(
    page.getByRole("heading", { name: "Pixel 7 Pro custom ROMs", level: 1 }),
  ).toBeVisible();
  const summary = page.locator("p").filter({ hasText: "can relock" }).first();
  await expect(summary).toContainText("hardened");

  const graphene = page
    .locator("tbody tr")
    .filter({ hasText: "GrapheneOS" })
    .first();
  await expect(graphene).toContainText("hardened");
  await expect(graphene).toContainText("relocking");
  await expect(
    graphene.getByRole("link", { name: "Hardening source for GrapheneOS" }),
  ).toHaveAttribute("href", /grapheneos\.org/);

  const lineage = page
    .locator("tbody tr")
    .filter({ hasText: "LineageOS" })
    .first();
  await expect(lineage).not.toContainText("hardened");
});

test("vendor support is shown only where a vendor page states it", async ({
  page,
}) => {
  await page.goto("/devices/fairphone/fp5");
  await expect(
    page.getByRole("heading", { name: "Vendor support" }),
  ).toBeVisible();
  await expect(
    page.getByText(/security support through 14 Sep(?:t)? 2031/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Vendor source" }),
  ).toHaveAttribute("href", /fairphone\.com/);

  // Pixel dates come from Wikipedia, so they are not published as vendor facts.
  await page.goto("/devices/google/cheetah");
  await expect(
    page.getByRole("heading", { name: "Vendor support" }),
  ).toHaveCount(0);
});

test("a ROM row and a device row have stable anchors", async ({ page }) => {
  await page.goto("/devices/google/cheetah#rom-grapheneos");
  await expect(page.locator("#rom-grapheneos")).toBeVisible();
  await expect(page.locator("#rom-grapheneos")).toContainText("GrapheneOS");

  await page.goto("/roms/grapheneos#device-google-cheetah");
  await expect(page.locator("#device-google-cheetah")).toBeVisible();
});

test("the support filters narrow the device's ROM list", async ({ page }) => {
  await page.goto("/devices/google/cheetah");

  const rows = page.locator("tbody tr");
  const total = await rows.count();

  await page.getByRole("button", { name: "Hardened", exact: true }).click();
  const hardened = page.locator("tbody tr");
  const hardenedCount = await hardened.count();
  expect(hardenedCount).toBeGreaterThan(0);
  expect(hardenedCount).toBeLessThan(total);
  for (let i = 0; i < hardenedCount; i++) {
    await expect(hardened.nth(i)).toContainText("hardened");
  }
  await expect(hardened.filter({ hasText: "GrapheneOS" })).toHaveCount(1);
  await expect(hardened.filter({ hasText: "AXP.OS" })).toHaveCount(1);

  await page.getByRole("button", { name: "Relocking", exact: true }).click();
  const relock = page.locator("tbody tr");
  const relockCount = await relock.count();
  expect(relockCount).toBeGreaterThan(0);
  for (let i = 0; i < relockCount; i++) {
    await expect(relock.nth(i)).toContainText("relocking");
  }

  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(total);
});
