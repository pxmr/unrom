import { expect, test } from "@playwright/test";

// The detail tables keep their sort and hidden columns in the URL: a view can
// be shared, and a reload or back/forward restores it. The loaders do not read
// those params, so changing them must not refetch the page payload.

test("the ROM table keeps its sort in the URL", async ({ page }) => {
  await page.goto("/roms/lineageos");
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: /^Codename/ }).click();
  await page.getByRole("menuitem", { name: "Sort descending" }).click();
  await expect(page).toHaveURL(/\?sort=codename\.desc$/);
  await expect(
    page.locator("thead th", { hasText: "Codename" }),
  ).toHaveAttribute("aria-sort", "descending");

  const firstDevice = page.locator("tbody tr").first().locator("td").first();
  const beforeReload = await firstDevice.innerText();

  await page.reload();
  await expect(
    page.locator("thead th", { hasText: "Codename" }),
  ).toHaveAttribute("aria-sort", "descending");
  expect(await firstDevice.innerText()).toBe(beforeReload);
});
