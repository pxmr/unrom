import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ timeout: 120_000 });

async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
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
      if (parseFloat(style.fontSize) < 13) {
        out.push(`${style.fontSize}: ${text.slice(0, 40)}`);
      }
    }
    return out;
  });
}

const PATHS = [
  "/",
  "/best-custom-roms",
  "/best-custom-roms-for-privacy",
  "/custom-roms-with-relockable-bootloader",
  "/best-custom-roms-for-old-phones",
  "/best-custom-roms-for-tablets",
  "/compare/lineageos-vs-crdroid",
  "/compare/grapheneos-vs-calyxos",
  "/compare/lineageos-vs-pixel-experience",
  "/browse",
  "/data",
  "/legal",
  "/methodology",
  "/install",
  "/brands",
  "/device-groups",
  "/device-groups/hardened",
  "/devices",
  "/devices/xiaomi",
  "/devices/google/cheetah",
  "/devices/google/cheetah/grapheneos",
  "/devices/huawei/madrid",
  "/devices/lenovo/jd2019",
  "/roms",
  "/roms/lineageos",
  "/roms/projectinfinityx",
  "/rom-compatibility",
  "/choose-device",
  "/choose-device?view=all",
];

test("every page renders text at 13px or larger", async ({ page }) => {
  for (const path of PATHS) {
    await page.goto(path);
    expect(await smallText(page), path).toEqual([]);
  }
});

test("key pages keep the floor on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/",
    "/devices/google/cheetah",
    "/devices/google/cheetah/grapheneos",
    "/roms/lineageos",
    "/rom-compatibility",
    "/choose-device",
  ]) {
    await page.goto(path);
    expect(await smallText(page), path).toEqual([]);
  }
});
