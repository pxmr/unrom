import { expect, test } from "@playwright/test";

test("the most supported path leads, then the device finder", async ({
  page,
}) => {
  await page.goto("/");

  const hero = await page.locator(".hero-panel").boundingBox();
  const most = await page
    .locator("section[aria-labelledby='most-supported']")
    .boundingBox();
  const finder = await page
    .locator("section[aria-labelledby='find-device']")
    .boundingBox();

  expect(hero).not.toBeNull();
  expect(most).not.toBeNull();
  expect(finder).not.toBeNull();
  if (!hero || !most || !finder) return;

  expect(most.y).toBeGreaterThan(hero.y + hero.height);
  expect(finder.y).toBeGreaterThan(most.y);
  await expect(
    page
      .locator(".hero-panel")
      .getByRole("link", { name: "Most supported devices" }),
  ).toHaveAttribute("href", "/choose-device");
  await expect(
    page.getByRole("link", { name: "See the best-supported combinations" }),
  ).toHaveAttribute("href", "/choose-device");
  await expect(
    page.getByRole("link", { name: /All [\d,]+ brands/ }).first(),
  ).toHaveAttribute("href", "/brands");
  await expect(
    page.locator("section[aria-labelledby='most-supported']").first(),
  ).toContainText(/Newest build \d{1,2} \w+ \d{4}/);
});

test("recent builds list a device and its ROM", async ({ page }) => {
  await page.goto("/");

  const section = page.locator("section[aria-labelledby='recently-updated']");
  await expect(section).toBeVisible();

  const row = section.locator("li").first();
  await expect(row.locator('a[href^="/devices/"]').first()).toHaveText(/\S/);
  await expect(row.locator('a[href^="/roms/"]').first()).toBeVisible();
  await expect(
    section.getByRole("link", { name: "Updated in the last 90 days" }),
  ).toHaveAttribute("href", "/device-groups/recently-updated");
});

test("the phone home keeps the brand tile and ROM grid compact", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const allBrands = page
    .getByRole("link", { name: /All [\d,]+ brands/ })
    .first();
  const label = allBrands.locator("span").last();
  expect(
    await label.evaluate(
      (element) => element.scrollWidth <= element.clientWidth + 1,
    ),
  ).toBe(true);

  const cards = page.locator("section[aria-labelledby='browse-roms'] li");
  const first = await cards.nth(0).boundingBox();
  const second = await cards.nth(1).boundingBox();
  expect(first).not.toBeNull();
  expect(second).not.toBeNull();
  if (!first || !second) return;
  expect(Math.abs(first.y - second.y)).toBeLessThan(2);
  expect(second.x).toBeGreaterThan(first.x);
});

// One type floor for the home page: nothing a reader has to read drops below
// 14px, at either layout.
test("home text is at least 14px", async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");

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
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (parseFloat(style.fontSize) < 14) {
          out.push(`${style.fontSize}: ${text.slice(0, 40)}`);
        }
      }
      return out;
    });

    expect(small, `${viewport.width}px`).toEqual([]);
  }
});
