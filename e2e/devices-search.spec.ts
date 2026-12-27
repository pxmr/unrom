import { expect, test } from "@playwright/test";

// `/devices` is the search results page for the device database: one field, a
// name-ordered list, and nothing else in between.

test("a query turns the directory into a results page", async ({ page }) => {
  await page.goto("/devices?q=pixel");

  await expect(
    page.getByRole("heading", {
      name: "Find custom ROMs for your device",
      level: 1,
    }),
  ).toHaveText("Find custom ROMs for your device");
  await expect(
    page.getByRole("heading", { level: 2, name: "Results for “pixel”" }),
  ).toBeVisible();
  await expect(page.getByText(/^\d[\d,]* devices$/)).toBeVisible();
  // The standing note about bootloaders belongs to the directory, not results.
  await expect(page.getByText(/bootloader/i)).toHaveCount(0);
});

test("the unfiltered directory says what it is for", async ({ page }) => {
  await page.goto("/devices");

  await expect(
    page.getByRole("heading", {
      name: "Find custom ROMs for your device",
      level: 1,
    }),
  ).toHaveText("Find custom ROMs for your device");
  await expect(
    page.getByText("See which custom ROMs support your device"),
  ).toBeVisible();
});

test("an empty query result suggests a codename and a way back", async ({
  page,
}) => {
  await page.goto("/devices?q=zzzznotadevice");

  await expect(
    page.getByText(/Nothing in the directory matches/),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "shiba" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Clear search" }),
  ).toBeVisible();
});

test("a group page carries its property as one removable chip", async ({
  page,
}) => {
  await page.goto("/device-groups/hardened");

  await expect(
    page.getByRole("link", { name: "Remove filter: Hardened ROMs" }),
  ).toHaveAttribute("href", "/devices");
  // The duplicate switcher between groups is gone.
  await expect(
    page.getByRole("link", { name: "Bootloader relocking", exact: true }),
  ).toHaveCount(0);
});

test("the directory is the one search surface", async ({ page }) => {
  await page.goto("/devices");

  // No second field, dialog or header shortcut beside the directory's own: the
  // header carries navigation and the theme, not a competing search.
  await expect(
    page.getByRole("button", { name: "Search devices", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.locator("header").getByRole("link", { name: "Search devices" }),
  ).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("combobox", { name: "Search devices" }),
  ).toHaveCount(1);
});

test("the field can be submitted on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/devices");

  await page.getByRole("combobox", { name: "Search devices" }).fill("pixel");
  await page.getByRole("button", { name: "Search", exact: true }).click();

  await expect(page).toHaveURL(/q=pixel/);
});

test("typing suggests devices and the keyboard opens one", async ({ page }) => {
  await page.goto("/devices");

  const field = page.getByRole("combobox", { name: "Search devices" });
  await field.fill("sweet");

  const listbox = page.getByRole("listbox", { name: "Device suggestions" });
  await expect(listbox).toBeVisible();
  await expect(listbox.getByRole("option").first()).toContainText(
    "Redmi Note 10 Pro",
  );

  await field.press("ArrowDown");
  await field.press("Enter");
  await expect(page).toHaveURL(/\/devices\/xiaomi\/sweet$/);
});

test("an arriving query does not open the suggestion panel", async ({
  page,
}) => {
  await page.goto("/devices?q=pixel");
  await expect(
    page.getByRole("combobox", { name: "Search devices" }),
  ).toHaveValue("pixel");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});

test("clearing empties the field and the slash key focuses it", async ({
  page,
}) => {
  await page.goto("/devices");

  const field = page.getByRole("combobox", { name: "Search devices" });
  await field.fill("pixel");
  await expect(page.getByRole("listbox")).toBeVisible();

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(field).toHaveValue("");

  await page.getByRole("heading", { level: 1 }).click();
  await page.keyboard.press("/");
  await expect(field).toBeFocused();
});

test("a removed filter URL returns to the directory", async ({ request }) => {
  for (const param of [
    "roms=1",
    "relock=supported",
    "updated=90",
    "hardened=1",
    "sort=roms",
  ]) {
    const response = await request.get(`/devices?${param}`, {
      maxRedirects: 0,
    });
    expect(response.status(), param).toBe(301);
    expect(response.headers()["location"], param).toBe("/devices");
  }

  const withQuery = await request.get("/devices?q=pixel&roms=1", {
    maxRedirects: 0,
  });
  expect(withQuery.headers()["location"]).toBe("/devices?q=pixel");
});

test("paging without a query returns to the directory", async ({ request }) => {
  const response = await request.get("/devices?page=2", { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  expect(response.headers()["location"]).toBe("/devices");
});
