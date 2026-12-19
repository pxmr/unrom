import { expect, test } from "@playwright/test";

test("an indexable pair page states its facts and sources", async ({
  page,
}) => {
  await page.goto("/devices/google/cheetah/grapheneos");

  await expect(
    page.getByRole("heading", {
      name: "GrapheneOS on Google Pixel 7 Pro",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://unrom.com/devices/google/cheetah/grapheneos",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);

  // The date follows the refreshed snapshot, so assert the fact is stated
  // rather than pinning the current build date.
  await expect(page.locator("time[datetime]").first()).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}$/,
  );
  const relock = page
    .locator("section")
    .filter({ hasText: "Bootloader relocking" });
  await expect(
    relock.getByRole("link", { name: "Project statement" }),
  ).toHaveAttribute("href", /grapheneos\.org/);
  const verifiedBoot = page
    .locator("section")
    .filter({ hasText: "Verified boot" });
  await expect(
    verifiedBoot.getByText("Supported", { exact: true }),
  ).toBeVisible();
  await expect(
    verifiedBoot.getByRole("link", { name: "Project statement" }),
  ).toHaveAttribute("href", /grapheneos\.org\/features/);
  await expect(
    page.getByRole("link", { name: "Security updates source" }),
  ).toHaveAttribute("href", /grapheneos\.org/);
  await expect(
    page.getByRole("link", { name: "Exploit protections source" }),
  ).toHaveAttribute("href", /grapheneos\.org/);

  await expect(
    page.getByRole("link", { name: "All ROMs for Google Pixel 7 Pro" }),
  ).toHaveAttribute("href", "/devices/google/cheetah");
  await expect(
    page.getByRole("link", { name: "All devices for GrapheneOS" }),
  ).toHaveAttribute("href", "/roms/grapheneos");
});

test("a project lifecycle statement labels a legacy pairing", async ({
  page,
}) => {
  await page.goto("/devices/xiaomi/vayu");
  const row = page.getByRole("row").filter({ hasText: "/e/OS" }).first();
  await expect(row.getByText("legacy — unsupported")).toBeVisible();
  await expect(
    row.getByRole("link", { name: "Lifecycle source for /e/OS" }),
  ).toHaveAttribute("href", "https://doc.e.foundation/devices");

  await page.goto("/devices/xiaomi/vayu/eos");
  const support = page
    .locator("section")
    .filter({ hasText: "Project support" });
  await expect(
    support.getByText("Not supported", { exact: true }),
  ).toBeVisible();
  await expect(support.getByText("legacy — unsupported")).toBeVisible();
  await expect(
    support.getByRole("link", { name: "Project statement" }),
  ).toHaveAttribute("href", "https://doc.e.foundation/devices");
});

test("a reference-only pair is noindex and canonical to the device", async ({
  page,
}) => {
  await page.goto("/devices/google/cheetah/axionaosp");

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://unrom.com/devices/google/cheetah",
  );
  await expect(
    page.getByText("No build date published for this pairing."),
  ).toBeVisible();
});

test("an unofficial build is labelled where it is listed", async ({ page }) => {
  await page.goto("/devices/xiaomi/lancelot/projectpixelage");
  await expect(
    page.getByText("Unofficial build as the source lists it."),
  ).toBeVisible();

  await page.goto("/devices/xiaomi/lancelot");
  const row = page
    .getByRole("row")
    .filter({ hasText: "Project PixelAge" })
    .first();
  await expect(row.getByText("unofficial")).toBeVisible();
});

test("the device table links a ROM to its pair page", async ({ page }) => {
  await page.goto("/devices/google/cheetah");

  await expect(
    page.locator('a[href="/devices/google/cheetah/grapheneos"]').first(),
  ).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "GrapheneOS" }).first();
  await expect(row.getByText("verified boot")).toBeVisible();
});
