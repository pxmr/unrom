import { expect, test, type Page } from "@playwright/test";

import { WEB_URL } from "./env.ts";

/**
 * Pageview beacons the page sent, in order. The route fulfils them locally so
 * the test never depends on the analytics instance, and the payload is what the
 * endpoint would have received.
 */
async function collectBeacons(page: Page): Promise<Record<string, unknown>[]> {
  const beacons: Record<string, unknown>[] = [];
  await page.route("**/navprobe", async (route) => {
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
    <script defer src="/navprobe.js" data-endpoint="/navprobe"></script>
  </head>
  <body>fixture</body>
</html>`;

/** Opens the fixture and returns the beacons it sent, initial one included. */
async function openFixture(page: Page): Promise<Record<string, unknown>[]> {
  const beacons = await collectBeacons(page);
  await page.route("**/navprobe-fixture*", (route) =>
    route.fulfill({ contentType: "text/html", body: FIXTURE }),
  );
  await page.goto("/navprobe-fixture");
  await expect.poll(() => beacons.length).toBe(1);
  return beacons;
}

test("a script tag reports the document and each URL change once", async ({
  page,
}) => {
  const beacons = await openFixture(page);

  // Exactly the fields this build selects, nothing else.
  expect(Object.keys(beacons[0]).sort()).toEqual([
    "elapsed",
    "language",
    "nav",
    "path",
    "screen",
    "tab",
    "title",
    "v",
    "visit",
  ]);
  expect(beacons[0]).toMatchObject({
    v: 1,
    path: "/navprobe-fixture",
    title: "Tracker fixture",
    nav: "load",
  });
  expect(beacons[0].visit).toMatch(/^[\w-]{8,64}$/);

  await page.evaluate(() => history.pushState({}, "", "/devices?q=pixel"));
  await expect.poll(() => beacons.length).toBe(2);
  expect(beacons[1]).toMatchObject({
    path: "/devices",
    query: "?q=pixel",
    nav: "push",
  });

  // The same URL twice is one pageview, not two.
  await page.evaluate(() => history.replaceState({}, "", "/devices?q=pixel"));
  await page.waitForTimeout(150);
  expect(beacons).toHaveLength(2);

  await page.goBack();
  await expect.poll(() => beacons.length).toBe(3);
  expect(beacons[2]).toMatchObject({
    path: "/navprobe-fixture",
    nav: "traverse",
  });
});

test("open tabs share one visit, and a closed one starts fresh", async ({
  context,
  page,
}) => {
  const first = await openFixture(page);

  const second = await context.newPage();
  const secondBeacons = await openFixture(second);
  expect(secondBeacons[0].visit).toBe(first[0].visit);

  // Reloading keeps the visit: sessionStorage outlives the document.
  await page.reload();
  await expect.poll(() => first.length).toBe(2);
  expect(first[1].visit).toBe(first[0].visit);

  await page.close();
  await second.close();

  const third = await context.newPage();
  const thirdBeacons = await openFixture(third);
  expect(thirdBeacons[0].visit).not.toBe(first[0].visit);
});

test("a domain gate keeps the beacon off other hosts", async ({ page }) => {
  const beacons = await collectBeacons(page);
  await page.route("**/gated-fixture*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: FIXTURE.replace(
        'data-endpoint="/navprobe"',
        'data-endpoint="/navprobe" data-domains="unrom.com"',
      ),
    }),
  );

  await page.goto("/gated-fixture");
  await page.waitForTimeout(300);
  expect(beacons).toHaveLength(0);
});

test("the layout installs both independent trackers", async ({ request }) => {
  const html = await (await request.get("/")).text();

  // navprobe: first-party, own endpoint.
  expect(html).toContain('src="/navprobe.js"');
  expect(html).toContain('data-endpoint="/navprobe"');
  // Umami: separate script, separate reports, no shared data path.
  expect(html).toContain("stats.unrom.com/script.js");
  expect(html).toContain(
    'data-website-id="d94ac089-b728-4feb-9833-bab08f629ad5"',
  );
});

test("the beacon file and endpoint are served", async ({ request }) => {
  const script = await request.get("/navprobe.js");
  expect(script.status()).toBe(200);
  expect(script.headers()["content-type"]).toContain("javascript");

  const malformed = await request.post("/navprobe", {
    data: { visit: "too-short" },
  });
  expect(malformed.status()).toBe(400);

  const protocolRelative = await request.post("/navprobe", {
    data: {
      visit: "5a0f9c0e-1a9b-4a70-9f1e-4b0f2c3a5d7e",
      path: "//evil.example",
    },
  });
  expect(protocolRelative.status()).toBe(400);

  const accepted = await request.post("/navprobe", {
    data: {
      v: 1,
      visit: "5a0f9c0e-1a9b-4a70-9f1e-4b0f2c3a5d7e",
      tab: "0b3c1f6a-6a54-4a2e-8a45-6f0f2ba6d8c1",
      path: "/devices/google/akita",
      query: "?q=pixel",
      title: "Pixel 8a",
      referrer: `${WEB_URL}/`,
      screen: "1280x720",
      language: "en-GB",
      nav: "push",
      elapsed: 1200,
    },
  });
  expect(accepted.status()).toBe(204);

  // A build without ids is valid too: no visit, no storage.
  const anonymous = await request.post("/navprobe", {
    data: {
      v: 1,
      path: "/devices",
      title: "Devices",
      nav: "load",
      elapsed: 10,
    },
  });
  expect(anonymous.status()).toBe(204);
});
