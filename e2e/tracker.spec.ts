import { expect, test, type Page } from "@playwright/test";

import { WEB_URL } from "./env.ts";

/**
 * Pageview beacons the page sent, in order. The route fulfils them locally so
 * the test never depends on the analytics instance, and the payload is what the
 * endpoint would have received.
 */
async function collectBeacons(page: Page): Promise<Record<string, unknown>[]> {
  const beacons: Record<string, unknown>[] = [];
  await page.route("**/track", async (route) => {
    const body = route.request().postData();
    if (body) {
      try {
        beacons.push(JSON.parse(body));
      } catch {
        // Malformed payloads are covered at the endpoint, not here.
      }
    }
    await route.fulfill({ status: 204 });
  });
  return beacons;
}

const FIXTURE = `<!doctype html>
<html lang="en">
  <head>
    <title>Tracker fixture</title>
    <script defer src="/track.js" data-endpoint="/track"></script>
  </head>
  <body>fixture</body>
</html>`;

test("a script tag reports the document and each URL change once", async ({
  page,
}) => {
  const beacons = await collectBeacons(page);
  await page.route("**/tracker-fixture*", (route) =>
    route.fulfill({ contentType: "text/html", body: FIXTURE }),
  );

  await page.goto("/tracker-fixture");
  await expect.poll(() => beacons.length).toBe(1);
  expect(beacons[0]).toMatchObject({
    v: 1,
    url: "/tracker-fixture",
    title: "Tracker fixture",
  });
  expect(beacons[0].session).toMatch(/^[\w-]{8,64}$/);
  expect(beacons[0]).not.toHaveProperty("id");
  // Session-only: nothing persists beyond the tab.
  expect(
    await page.evaluate(() => localStorage.getItem("track.visitor")),
  ).toBeNull();

  await page.evaluate(() => history.pushState({}, "", "/devices?q=pixel"));
  await expect.poll(() => beacons.length).toBe(2);
  expect(beacons[1].url).toBe("/devices?q=pixel");

  // The same URL twice is one pageview, not two.
  await page.evaluate(() => history.replaceState({}, "", "/devices?q=pixel"));
  await page.waitForTimeout(150);
  expect(beacons).toHaveLength(2);

  await page.goBack();
  await expect.poll(() => beacons.length).toBe(3);
  expect(beacons[2].url).toBe("/tracker-fixture");
});

test("a domain gate keeps the beacon off other hosts", async ({ page }) => {
  const beacons = await collectBeacons(page);
  await page.route("**/gated-fixture*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: FIXTURE.replace(
        'data-endpoint="/track"',
        'data-endpoint="/track" data-domains="unrom.com"',
      ),
    }),
  );

  await page.goto("/gated-fixture");
  await page.waitForTimeout(300);
  expect(beacons).toHaveLength(0);
});

test("the layout installs the first-party beacon", async ({ request }) => {
  const html = await (await request.get("/")).text();

  expect(html).toContain('src="/track.js"');
  expect(html).toContain('data-domains="unrom.com"');
  // The analytics instance must not be loaded into the page any more.
  expect(html).not.toContain("stats.unrom.com/script.js");
});

test("the beacon file and endpoint are served", async ({ page, request }) => {
  const script = await request.get("/track.js");
  expect(script.status()).toBe(200);
  expect(script.headers()["content-type"]).toContain("javascript");

  const malformed = await request.post("/track", {
    data: { id: "too-short" },
  });
  expect(malformed.status()).toBe(400);

  const accepted = await request.post("/track", {
    data: {
      v: 1,
      session: "5a0f9c0e-1a9b-4a70-9f1e-4b0f2c3a5d7e",
      url: "/devices/google/akita",
      title: "Pixel 8a",
      referrer: `${WEB_URL}/`,
      screen: "1280x720",
      language: "en-GB",
    },
  });
  expect(accepted.status()).toBe(204);
});
