import { expect, test } from "@playwright/test";
import { proxyApi } from "./api-proxy.ts";
import { WEB_URL } from "./env.ts";

// The dataset is immutable per deployment, so client-side navigations must be
// served from the in-memory cache: once a route has been visited, going back to
// it must not trigger a loader `.data` request or an `/api/*` fetch.
test("repeat client navigations do not hit the network", async ({ page }) => {
  // The harness does not proxy /api; forward client fetches to the API server.
  await proxyApi(page);

  const network: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes(".data") || url.startsWith(`${WEB_URL}/api/`)) {
      network.push(url);
    }
  });

  const paths = ["/devices", "/choose-device", "/"];
  const link = (path: string) =>
    page.locator(`a[href="${path}"]:visible`).first();

  await page.goto("/");

  // Warm the cache for every top-level route with real client navigations.
  for (const path of paths) {
    await link(path).click();
    await page.waitForURL(`**${path}`);
  }

  // Any further navigation should be served entirely from memory.
  network.length = 0;
  for (const path of paths) {
    await link(path).click();
    await page.waitForURL(`**${path}`);
  }

  expect(network).toEqual([]);
});

test("client navigation renders the destination table", async ({ page }) => {
  await proxyApi(page);

  await page.goto("/");
  const menu = page.locator("#mega-menu");
  // Hydration may land after the first pointer move; retry the hover.
  await expect(async () => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Browse", exact: true })
      .hover();
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await menu.getByRole("link", { name: /Custom ROMs/ }).click();
  await page.waitForURL("**/roms");
  await expect(
    page.getByRole("heading", { name: "Custom ROMs", level: 1, exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('main a[href="/roms/lineageos"]').first(),
  ).toBeVisible();
});

test("hovering a section opens the mega menu", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const browse = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Browse", exact: true });
  // Hydration may land after the first pointer move; retry the hover.
  await expect(async () => {
    await browse.hover();
    await expect(page.locator("#mega-menu")).toBeVisible({
      timeout: 1_000,
    });
  }).toPass({ timeout: 10_000 });
  await expect(browse).toHaveAttribute("aria-expanded", "true");
});

test("moving off the panel's sides closes the mega menu", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const menu = page.locator("#mega-menu");
  await expect(async () => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Browse", exact: true })
      .hover();
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });

  const box = await menu.boundingBox();
  expect(box).not.toBeNull();
  // Far left of the panel at the panel's own height: this used to be inside a
  // full-width hover wrapper, so the menu never closed sideways.
  await page.mouse.move(5, (box as { y: number }).y + 40);
  await expect(menu).toHaveCount(0);
});

test("browse opens the database pages", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const menu = page.locator("#mega-menu");
  await expect(async () => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Browse", exact: true })
      .hover();
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });

  await expect(menu.getByRole("link", { name: /All devices/ })).toHaveAttribute(
    "href",
    "/devices",
  );
  await expect(
    menu.getByRole("link", { name: /ROM compatibility/ }),
  ).toHaveAttribute("href", "/rom-compatibility");
  await expect(menu.getByRole("link", { name: /Brands/ })).toHaveAttribute(
    "href",
    "/brands",
  );
  await expect(menu.getByRole("link", { name: /Custom ROMs/ })).toHaveAttribute(
    "href",
    "/roms",
  );
  await expect(menu.getByRole("link", { name: /Data & API/ })).toHaveAttribute(
    "href",
    "/data",
  );
  await expect(menu.getByRole("link", { name: /Methodology/ })).toHaveAttribute(
    "href",
    "/methodology",
  );

  // Data is not a top-level section; its card and the static footer both
  // keep the URL reachable.
  const triggers = page
    .getByRole("navigation", { name: "Main" })
    .locator(":scope > div:not(#mega-menu)");
  await expect(triggers.locator('a[href="/data"]')).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Project" })
      .getByRole("link", { name: "Data & API", exact: true }),
  ).toBeVisible();
});

test("the primary nav links the two jobs", async ({ page }) => {
  await page.goto("/");

  const nav = page.getByRole("navigation", { name: "Main" });
  await nav
    .getByRole("link", { name: "Find your device", exact: true })
    .click();
  await expect(page).toHaveURL(/\/devices$/);

  await nav
    .getByRole("link", { name: "Most supported devices", exact: true })
    .click();
  await expect(page).toHaveURL(/\/choose-device$/);
});

test("most supported opens the support ranking", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Most supported devices", exact: true })
    .click();

  await expect(page).toHaveURL(/\/choose-device$/);
  await expect(
    page.getByRole("heading", {
      name: "Best devices for custom ROM support",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator("main ul > li").first()).toBeVisible();
});

test("the mega menu opens when the API is unreachable", async ({ page }) => {
  // The menu is curated navigation, not a data view. Every client-side API
  // call fails here, so shortcuts that waited on a fetch would disappear.
  await page.route("**/api/**", (route) => route.abort());

  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const nav = page.getByRole("navigation", { name: "Main" });
  const menu = page.locator("#mega-menu");
  const show = async (name: string) => {
    await expect(async () => {
      await nav.getByRole("link", { name, exact: true }).hover();
      await expect(menu).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 10_000 });
  };

  await show("Browse");
  await expect(
    menu.getByRole("link", { name: /ROM compatibility/ }),
  ).toBeVisible();
  await expect(menu.getByRole("link", { name: /Brands/ })).toBeVisible();
  await expect(menu.getByRole("link", { name: /Custom ROMs/ })).toBeVisible();
});

test("mega menu opens from the keyboard and closes with Escape", async ({
  page,
}) => {
  await page.goto("/");

  const browse = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Browse", exact: true });
  await browse.focus();
  await page.keyboard.press("ArrowDown");

  await expect(page.locator("#mega-menu")).toBeVisible();
  await expect(page.locator("#mega-menu")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.locator("#mega-menu")).toHaveCount(0);
  await expect(browse).toBeFocused();
});

test("the mega menu paints above page content", async ({ page }) => {
  await page.goto("/roms/lineageos");
  await page.waitForLoadState("networkidle");

  const browse = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Browse", exact: true });
  await expect(async () => {
    await browse.hover();
    await expect(page.locator("#mega-menu")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });

  const box = await page.locator("#mega-menu").boundingBox();
  expect(box).not.toBeNull();
  // A point inside the panel that also sits over the page behind it: the
  // header is 64px tall, so the panel's top edge overlaps the first content.
  const top = await page.evaluate(
    (y) => {
      const element = document.elementFromPoint(500, y);
      return element?.closest("#mega-menu")
        ? "menu"
        : (element?.tagName ?? "none");
    },
    (box as { y: number }).y + 10,
  );
  expect(top).toBe("menu");
});

test("navigation closes the mega menu", async ({ page }) => {
  await page.goto("/");
  const menu = page.locator("#mega-menu");
  // Hydration may land after the first pointer move; retry the hover.
  await expect(async () => {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Browse", exact: true })
      .hover();
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await menu.getByRole("link", { name: /Custom ROMs/ }).click();
  await page.waitForURL("**/roms");

  // Scroll restoration re-evaluates hover after the route settles; a
  // stationary pointer must not reopen the panel.
  await page.waitForTimeout(600);
  await expect(menu).toHaveCount(0, { timeout: 10_000 });
});

test("client navigation survives a failing /api index", async ({ page }) => {
  await proxyApi(page);

  // The endpoint index is optional page chrome. Simulate a proxy that routes
  // bare /api to the web app instead of the API, as the old Caddyfile did, so
  // the client loader gets a 404 instead of the endpoint list.
  await page.route("**/api", (route) =>
    route.fulfill({
      status: 404,
      contentType: "text/plain",
      body: "Not Found",
    }),
  );

  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Project" })
    .getByRole("link", { name: "Data & API" })
    .click();
  await page.waitForURL("**/data");

  await expect(page.getByRole("heading", { name: "Downloads" })).toBeVisible();
  await expect(page.getByText(/endpoint list is unavailable/i)).toBeVisible();
});

// No proxyApi here: this exercises the standalone server's own /api proxy, so
// `npm start --workspace web` works without a reverse proxy in front.
test("the standalone server proxies /api for client navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Project" })
    .getByRole("link", { name: "Data & API" })
    .click();
  await page.waitForURL("**/data");

  await expect(page.getByRole("heading", { name: "Downloads" })).toBeVisible();
  await expect(
    page.locator("code", { hasText: "/api/devices/letters" }),
  ).toBeVisible();
});

test("device group pages list their property", async ({ page }) => {
  await page.goto("/device-groups");
  await expect(
    page.getByRole("heading", { name: "Device groups", level: 1 }),
  ).toBeVisible();
  await expect(page.locator('a[href="/device-groups/hardened"]')).toBeVisible();

  await page.goto("/device-groups/hardened");
  await expect(
    page.getByRole("heading", {
      name: "Devices with a hardened ROM",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator("a.device-row").first()).toBeVisible();
});

test("a brand page lists its devices", async ({ page }) => {
  await page.goto("/devices/xiaomi");

  await expect(
    page.getByRole("heading", { name: "Xiaomi", level: 1, exact: true }),
  ).toBeVisible();
  await expect(page.locator("a.device-row").first()).toBeVisible();
});

test("the brands index opens a brand page", async ({ page }) => {
  await page.goto("/brands");
  await page.getByLabel("Filter brands").fill("Xiaomi");
  await expect(page.getByRole("status")).toHaveText(/1 of [\d,]+ brands/);

  await page.getByRole("link", { name: /Xiaomi/ }).click();
  await expect(page).toHaveURL(/\/devices\/xiaomi$/);
  await expect(
    page.getByRole("heading", { name: "Xiaomi", level: 1, exact: true }),
  ).toBeVisible();
  await expect(page.locator("a.device-row").first()).toBeVisible();
});

test("a ROM page themes the whole page", async ({ page }) => {
  const brandOn = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const raw = getComputedStyle(element).getPropertyValue("--brand").trim();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#000";
      context.fillStyle = raw;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data).join(",");
    });

  await page.goto("/devices");
  const plain = await brandOn("html");

  await page.goto("/roms/lineageos");
  await expect(page.locator("html")).toHaveAttribute("data-rom", "lineageos");
  const themed = await brandOn("main .rom-page");

  // The palette is derived, so compare the rendered colour, not the token.
  expect(themed).not.toBe(plain);
});

test("the LineageOS page shows the ROM mark and palette", async ({ page }) => {
  await page.goto("/roms/lineageos");

  const hero = page.locator("main .hero-panel");
  await expect(hero).toBeVisible();
  await expect(hero.locator('[data-rom-mark="lineageos"]')).toBeVisible();
});

test("the directory waits for a query", async ({ page }) => {
  await page.goto("/devices");

  await expect(
    page.getByRole("heading", {
      name: "Find custom ROMs for your device",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator(".index-frame")).toHaveCount(0);
});

test("a brand page paginates its devices", async ({ page }) => {
  await page.goto("/devices/xiaomi");
  await expect(page.getByRole("link", { name: "Page 1" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.locator("a.device-row")).toHaveCount(200);

  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/\/devices\/xiaomi\?page=2$/);
  await expect(page.getByRole("link", { name: "Page 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.locator("a.device-row")).toHaveCount(200);
});

test("old letter URLs redirect to the directory", async ({ page }) => {
  await page.goto("/devices/letter/g");
  await page.waitForURL("**/devices");
  await expect(
    page.getByRole("heading", {
      name: "Find custom ROMs for your device",
      level: 1,
      exact: true,
    }),
  ).toBeVisible();
});

test("old letter filters redirect to the directory", async ({ page }) => {
  await page.goto("/devices?letter=g");
  await page.waitForURL("**/devices");
});

test("uppercase brand filters redirect to lowercase", async ({ page }) => {
  await page.goto("/devices?vendor=Xiaomi");
  await page.waitForURL("**/devices/xiaomi");
  await expect(
    page.getByRole("heading", { name: "Xiaomi", level: 1, exact: true }),
  ).toBeVisible();
});

test("the ROM page links the project source when one is recorded", async ({
  page,
}) => {
  await page.goto("/roms/lineageos");
  await expect(
    page.getByRole("link", { name: "Project source" }),
  ).toHaveAttribute("href", "https://github.com/LineageOS");

  // A ROM without a recorded source shows no link rather than a guessed one.
  await page.goto("/roms/yaapex");
  await expect(page.getByRole("link", { name: "Project source" })).toHaveCount(
    0,
  );
});

test("the ROMs index separates covered from catalogue", async ({ page }) => {
  await page.goto("/roms");

  await expect(
    page.getByRole("heading", { name: "With device data" }),
  ).toBeVisible();
  await expect(page.getByText(/No device data yet/)).toBeVisible();
  await expect(
    page.locator('main a[href="/roms/lineageos"]').first(),
  ).toBeVisible();
});

test("the ROMs filter opens the catalogue for a match", async ({ page }) => {
  await page.goto("/roms");
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    await page.getByLabel("Filter ROMs").fill("AlphaDroid");
    await expect(page.getByRole("status")).toHaveText(/1 of [\d,]+ ROMs/, {
      timeout: 1_500,
    });
  }).toPass({ timeout: 10_000 });

  await expect(page.getByRole("link", { name: "AlphaDroid" })).toBeVisible();
});

test("the brands index links to a brand", async ({ page }) => {
  await page.goto("/brands");

  await expect(
    page.getByRole("heading", { name: "Brands", level: 1, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Xiaomi/ })).toHaveAttribute(
    "href",
    "/devices/xiaomi",
  );
  await expect(page.getByRole("link", { name: /Xiaomi/ })).toContainText(
    "ROMs",
  );
});

test("the brands filter narrows the list", async ({ page }) => {
  await page.goto("/brands");
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    await page.getByLabel("Filter brands").fill("sams");
    await expect(page.getByRole("status")).toHaveText(/1 of [\d,]+ brands/, {
      timeout: 1_500,
    });
  }).toPass({ timeout: 10_000 });

  await expect(page.getByRole("link", { name: /Samsung/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Xiaomi/ })).toHaveCount(0);
});

test("the mobile menu is a sheet with the directory shortcuts", async ({
  page,
}) => {
  await proxyApi(page);

  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");

  // The header is a single row on mobile, so the section links live in the
  // sheet rather than a second navigation row.
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();

  const trigger = page.getByRole("button", { name: "Open menu" });
  await trigger.click();
  const sheet = page.getByRole("dialog", { name: "Menu" });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('a[href="/devices"]').first()).toBeVisible();
  // The header keeps no search control on a phone, so this shortcut carries the
  // magnifier that used to sit there.
  await expect(
    sheet
      .getByRole("link", { name: "Find your device" })
      .locator("svg")
      .first(),
  ).toBeVisible();
  await expect(
    sheet
      .getByRole("link", { name: "Most supported devices" })
      .locator("svg")
      .first(),
  ).toBeVisible();
  await expect(sheet.locator('a[href="/rom-compatibility"]')).toBeVisible();
  await expect(sheet.locator('a[href="/choose-device"]')).toBeVisible();
  await expect(sheet.locator('a[href="/brands"]')).toBeVisible();

  // Escape closes it and hands focus back to the trigger.
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(trigger).toBeFocused();

  // A navigation from the sheet closes it too.
  await trigger.click();
  await sheet.locator('a[href="/brands"]').click();
  await expect(page).toHaveURL(/\/brands$/);
  await expect(sheet).toHaveCount(0);
});
