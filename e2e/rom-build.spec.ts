import { expect, test } from "@playwright/test";

const DATE = /\d{1,2} [A-Z][a-z]+ \d{4}/;

test("ROM pages state the newest build when every device reports one", async ({
  page,
}) => {
  await page.goto("/roms/grapheneos");

  await expect(
    page.getByText(new RegExp(`Newest build ${DATE.source}`)),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Build feed", exact: true }),
  ).toHaveAttribute("href", "https://grapheneos.org/releases");
});

test("ROM pages state when their sources were last reached", async ({
  page,
}) => {
  await page.goto("/roms/grapheneos");
  await expect(
    page.getByText(new RegExp(`Last source fetch ${DATE.source}`)),
  ).toBeVisible();

  // Silence is the right answer for a tracked project with no fetchable source.
  await page.goto("/roms/aokp");
  await expect(page.getByText(/Last source fetch/)).toHaveCount(0);
});

test("an active project with an old last build is labelled", async ({
  page,
}) => {
  // Active since the catalogue only says it ships something; the newest build
  // is from 2023, which the page has to say out loud.
  await page.goto("/roms/pixelextended");
  await expect(page.getByText("Last build 3 years ago")).toBeVisible();

  await page.goto("/roms/witaqua");
  await expect(page.getByText("Last build over a year ago")).toBeVisible();

  // A current build needs no label.
  await page.goto("/roms/crdroid");
  await expect(page.getByText(/^Last build /)).toHaveCount(0);
});

test("ROM pages distinguish roster commit date from fetch date", async ({
  page,
}) => {
  await page.goto("/roms/pixysos");
  await expect(
    page.getByText("Roster last updated 27 September 2024"),
  ).toBeVisible();
  await expect(page.getByText(/Last source fetch/)).toBeVisible();
});

test("ROM pages say how many devices report a build", async ({ page }) => {
  await page.goto("/roms/alphadroid");

  await expect(
    page.getByText(
      new RegExp(
        `Newest build ${DATE.source} · build dates for [\\d,]+ of [\\d,]+ devices`,
      ),
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Build feed", exact: true }),
  ).toHaveAttribute("href", "https://alphadroid.org/data/devices.json");
});
