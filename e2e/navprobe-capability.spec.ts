import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

// The visit capability needs an artifact that includes the identifier fields,
// which unrom itself does not ship. This spec builds one, serves it from a
// throwaway origin, and drives two tabs against it.

const FIXTURE = `<!doctype html>
<html lang="en">
  <head>
    <title>Navprobe ids</title>
    <script defer src="/navprobe.js" data-endpoint="/navprobe"></script>
  </head>
  <body>fixture</body>
</html>`;

let server: Server;
let origin = "";
let source = "";
let beacons: Record<string, unknown>[] = [];

test.beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), "navprobe-"));
  const artifact = join(dir, "navprobe.js");
  execFileSync(process.execPath, [
    "--disable-warning=ExperimentalWarning",
    resolve(process.cwd(), "navprobe/build.ts"),
    "--fields",
    "path,tab,visit",
    "--out",
    artifact,
    "--manifest",
    join(dir, "manifest.json"),
  ]);
  source = readFileSync(artifact, "utf8");

  server = createServer((request, response) => {
    if (request.method === "POST") {
      let body = "";
      request.on("data", (chunk) => (body += chunk));
      request.on("end", () => {
        try {
          beacons.push(JSON.parse(body));
        } catch {
          // A malformed payload is not what this spec is about.
        }
        response.writeHead(204).end();
      });
      return;
    }
    if (request.url === "/navprobe.js") {
      response.writeHead(200, { "content-type": "text/javascript" });
      response.end(source);
      return;
    }
    response.writeHead(200, { "content-type": "text/html" });
    response.end(FIXTURE);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address() as AddressInfo;
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  await new Promise<void>((done) => server.close(() => done()));
});

test.beforeEach(() => {
  beacons = [];
});

async function open(page: Page): Promise<Record<string, unknown>> {
  const before = beacons.length;
  await page.goto(`${origin}/`);
  await expect.poll(() => beacons.length).toBeGreaterThan(before);
  return beacons[before];
}

test("the id build coordinates over BroadcastChannel and stores nothing", () => {
  expect(source).toContain("BroadcastChannel");
  expect(source).not.toContain("sessionStorage");
  expect(source).not.toContain("localStorage");
});

test("open tabs share one visit, and closing them starts a new one", async ({
  context,
  page,
}) => {
  const first = await open(page);
  expect(first.visit).toMatch(/^[\w-]{8,64}$/);
  expect(first.tab).toMatch(/^[\w-]{8,64}$/);

  const second = await context.newPage();
  const secondBeacon = await open(second);
  expect(secondBeacon.visit).toBe(first.visit);
  // A tab is its own document, so it has its own tab id.
  expect(secondBeacon.tab).not.toBe(first.tab);

  // Reloading one page keeps the shared visit but makes a new document, so its
  // tab id changes.
  await page.reload();
  await expect.poll(() => beacons.length).toBe(3);
  expect(beacons[2].visit).toBe(first.visit);
  expect(beacons[2].tab).not.toBe(first.tab);

  await page.close();
  await second.close();
  await new Promise((done) => setTimeout(done, 100));

  const third = await context.newPage();
  const thirdBeacon = await open(third);
  expect(thirdBeacon.visit).not.toBe(first.visit);
});

test("reloading the only open page starts a new visit", async ({ page }) => {
  const first = await open(page);
  await page.reload();
  await expect.poll(() => beacons.length).toBe(2);
  expect(beacons[1].visit).not.toBe(first.visit);
});

test("simultaneously opened tabs elect one visit", async ({
  context,
  page,
}) => {
  const second = await context.newPage();
  await Promise.all([page.goto(`${origin}/`), second.goto(`${origin}/`)]);
  await expect.poll(() => beacons.length).toBe(2);
  const [a, b] = beacons;
  expect(a.visit).toBe(b.visit);
});
