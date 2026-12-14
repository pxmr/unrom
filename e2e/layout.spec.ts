import { expect, test } from "@playwright/test";

test.describe("phone below the copy", () => {
  test.use({ viewport: { width: 700, height: 900 } });

  test("shows the phone below the copy and steps it by hand", async ({
    page,
  }) => {
    await page.goto("/");

    const hero = page.locator(".hero-panel");
    // The desktop illustration is in the DOM but display:none below `lg`;
    // the phone this test is about is the one below the copy.
    const phone = hero
      .locator('img[src="/brand/lineageos.png"]:visible')
      .first();
    const field = await hero
      .getByRole("link", { name: "Search devices" })
      .boundingBox();
    const phoneBox = await phone.boundingBox();

    await expect(phone).toBeVisible();
    expect(field).not.toBeNull();
    expect(phoneBox).not.toBeNull();
    if (!field || !phoneBox) return;
    expect(phoneBox.y).toBeGreaterThan(field.y);

    await hero.getByRole("button", { name: "Show GrapheneOS" }).click();

    await expect(
      hero.getByRole("button", { name: "Show GrapheneOS" }),
    ).toHaveAttribute("aria-current", "true");
    // The home page wears the global theme; stepping the phone never re-themes
    // it, so no per-ROM palette is applied to the document.
    await expect(page.locator("html")).not.toHaveAttribute("data-rom", /.*/);
  });
});

test("the smallest screens show the copy without the decorative phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const hero = page.locator(".hero-panel");
  expect(
    await hero.locator('img[src="/brand/lineageos.png"]:visible').count(),
  ).toBe(0);
  await expect(
    hero.getByRole("link", { name: "Search devices" }),
  ).toBeVisible();
});

test("the theme button switches light and dark", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();

  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(
    page.getByRole("button", { name: "Switch to light theme" }),
  ).toBeVisible();

  // A theme change is a paint change, not a modal: the page still scrolls.
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).overflowY,
    ),
  ).not.toBe("hidden");

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});
