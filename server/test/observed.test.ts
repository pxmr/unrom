import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  emptyLedger,
  parseRetryAfter,
  probeObserved,
  pruneLedger,
  readObservedLedger,
  selectObservedUrls,
  writeObservedLedger,
  type ObservedLedger,
} from "../src/build/observed.ts";
import { classifyObserved, hostOf, type Probe } from "../src/build/probe.ts";

const NOW = new Date("2026-12-19T12:00:00.000Z");

test("observed probes distinguish dead, blocked and unreachable", () => {
  assert.equal(classifyObserved({ status: 200, error: null }), "ok");
  assert.equal(classifyObserved({ status: 301, error: null }), "ok");
  assert.equal(classifyObserved({ status: 404, error: null }), "dead");
  assert.equal(classifyObserved({ status: 410, error: null }), "dead");
  for (const status of [401, 403, 429, 451]) {
    assert.equal(classifyObserved({ status, error: null }), "blocked");
  }
  assert.equal(classifyObserved({ status: 503, error: null }), "unreachable");
  assert.equal(
    classifyObserved({ status: null, error: "timeout" }),
    "unreachable",
  );
});

test("Retry-After accepts seconds or an HTTP date and is capped", () => {
  assert.equal(parseRetryAfter("120", NOW), 120_000);
  assert.equal(parseRetryAfter("Sat, 19 Dec 2026 12:01:00 GMT", NOW), 60_000);
  assert.equal(parseRetryAfter("not a delay", NOW), null);
  assert.equal(parseRetryAfter(null, NOW), null);
  assert.equal(parseRetryAfter("999999999", NOW), 7 * 86_400_000);
});

test("the due queue spreads hosts instead of slicing URL order", () => {
  const urls = [
    ...Array.from({ length: 60 }, (_, i) => `https://a.example/${i}`),
    ...Array.from({ length: 30 }, (_, i) => `https://b.example/${i}`),
    ...Array.from({ length: 10 }, (_, i) => `https://c.example/${i}`),
  ];
  const seen = new Set<string>();
  let ledger: ObservedLedger = emptyLedger();

  for (let run = 0; run < 5; run++) {
    const selection = selectObservedUrls(urls, ledger, NOW, 20);
    assert.equal(selection.selected.length, 20);
    const hosts = new Set(selection.selected.map(hostOf));
    assert.ok(hosts.size > 1, `run ${run} clustered on ${[...hosts]}`);
    for (const url of selection.selected) {
      assert.equal(seen.has(url), false, `${url} probed twice`);
      seen.add(url);
    }
    ledger = {
      generatedAt: NOW.toISOString(),
      hosts: [],
      entries: [
        ...ledger.entries,
        ...selection.selected.map((url) => ({
          url,
          state: "ok" as const,
          httpStatus: 200,
          error: null,
          checkedAt: NOW.toISOString(),
          attempts: 1,
          nextCheckAt: "2026-12-26T12:00:00.000Z",
        })),
      ],
    };
  }
  assert.equal(seen.size, urls.length);
});

test("future checks and blocked hosts are deferred", () => {
  const urls = [
    "https://ok.example/due",
    "https://ok.example/future",
    "https://blocked.example/one",
    "https://blocked.example/two",
    "https://other.example/new",
  ];
  const ledger: ObservedLedger = {
    generatedAt: NOW.toISOString(),
    entries: [
      {
        url: "https://ok.example/future",
        state: "ok",
        httpStatus: 200,
        error: null,
        checkedAt: NOW.toISOString(),
        attempts: 1,
        nextCheckAt: "2026-12-20T12:00:00.000Z",
      },
    ],
    hosts: [
      {
        host: "blocked.example",
        state: "blocked",
        httpStatus: 403,
        error: null,
        checkedAt: NOW.toISOString(),
        nextCheckAt: "2026-12-20T12:00:00.000Z",
      },
    ],
  };
  const selection = selectObservedUrls(urls, ledger, NOW, 10);
  assert.deepEqual(selection.selected.sort(), [
    "https://ok.example/due",
    "https://other.example/new",
  ]);
  assert.equal(selection.deferred, 2);
  assert.equal(selection.blockedHosts.length, 1);
  assert.equal(selection.blockedHosts[0]?.citations, 2);

  const later = new Date("2026-12-21T12:00:00.000Z");
  const after = selectObservedUrls(urls, ledger, later, 10);
  assert.ok(after.selected.includes("https://blocked.example/one"));
  assert.ok(after.selected.includes("https://blocked.example/two"));
});

test("a blocking host trips a cooldown and skips its remaining URLs", async () => {
  const urls = [
    "https://blocked.example/1",
    "https://blocked.example/2",
    "https://blocked.example/3",
    "https://ok.example/1",
  ];
  const probe = async (url: string): Promise<Probe> =>
    hostOf(url) === "blocked.example"
      ? { status: 403, error: null, retryAfter: "3600" }
      : { status: 200, error: null };

  const result = await probeObserved(emptyLedger(), urls, {
    now: NOW,
    probe,
    perHostConcurrency: 1,
    hostFailureThreshold: 2,
  });

  assert.deepEqual(
    result.outcomes.map((outcome) => [outcome.url, outcome.state]),
    [
      ["https://blocked.example/1", "blocked"],
      ["https://blocked.example/2", "blocked"],
      ["https://ok.example/1", "ok"],
    ],
  );
  assert.deepEqual(result.skipped, ["https://blocked.example/3"]);
  assert.deepEqual(
    result.ledger.hosts.map((entry) => [
      entry.host,
      entry.state,
      entry.httpStatus,
      entry.nextCheckAt,
    ]),
    [["blocked.example", "blocked", 403, "2026-12-19T13:00:00.000Z"]],
  );
});

test("transient failures retry before becoming unreachable", async () => {
  let calls = 0;
  const flaky = await probeObserved(
    emptyLedger(),
    ["https://flaky.example/one"],
    {
      now: NOW,
      probe: async () => {
        calls++;
        return calls === 1
          ? { status: 503, error: null }
          : { status: 200, error: null };
      },
      sleep: async () => {},
      retryDelayMs: 0,
    },
  );
  assert.equal(flaky.outcomes[0]?.state, "ok");
  assert.equal(flaky.outcomes[0]?.attempts, 2);

  let downCalls = 0;
  const down = await probeObserved(
    emptyLedger(),
    ["https://down.example/one"],
    {
      now: NOW,
      probe: async () => {
        downCalls++;
        return { status: 503, error: null };
      },
      sleep: async () => {},
      retryDelayMs: 0,
    },
  );
  assert.equal(downCalls, 2);
  assert.equal(down.outcomes[0]?.state, "unreachable");
  assert.equal(down.outcomes[0]?.attempts, 2);
  assert.equal(down.ledger.entries[0]?.nextCheckAt, "2026-12-19T18:00:00.000Z");
});

test("repeated unreachable URLs cool the host and skip the rest", async () => {
  const urls = [
    "https://down.example/1",
    "https://down.example/2",
    "https://down.example/3",
  ];
  const result = await probeObserved(emptyLedger(), urls, {
    now: NOW,
    probe: async () => ({ status: 503, error: null }),
    sleep: async () => {},
    retryDelayMs: 0,
    perHostConcurrency: 1,
    hostFailureThreshold: 2,
  });
  assert.equal(result.outcomes.length, 2);
  assert.deepEqual(result.skipped, ["https://down.example/3"]);
  assert.equal(result.ledger.hosts[0]?.state, "unreachable");
});

test("a dead citation is due again on the next run", async () => {
  const result = await probeObserved(
    emptyLedger(),
    ["https://gone.example/one"],
    {
      now: NOW,
      probe: async () => ({ status: 404, error: null }),
    },
  );
  assert.equal(result.outcomes[0]?.state, "dead");
  assert.equal(result.ledger.entries[0]?.nextCheckAt, NOW.toISOString());
  assert.ok(
    selectObservedUrls(
      ["https://gone.example/one"],
      result.ledger,
      NOW,
      10,
    ).selected.includes("https://gone.example/one"),
  );
});

test("the ledger is pruned to current citations and round-trips sorted", async () => {
  const urls = ["https://a.example/one", "https://b.example/two"];
  const ledger: ObservedLedger = {
    generatedAt: NOW.toISOString(),
    entries: [
      {
        url: "https://b.example/two",
        state: "ok",
        httpStatus: 200,
        error: null,
        checkedAt: NOW.toISOString(),
        attempts: 1,
        nextCheckAt: "2026-12-26T12:00:00.000Z",
      },
      {
        url: "https://old.example/gone",
        state: "ok",
        httpStatus: 200,
        error: null,
        checkedAt: NOW.toISOString(),
        attempts: 1,
        nextCheckAt: "2026-12-26T12:00:00.000Z",
      },
    ],
    hosts: [
      {
        host: "old.example",
        state: "blocked",
        httpStatus: 403,
        error: null,
        checkedAt: NOW.toISOString(),
        nextCheckAt: "2026-12-20T12:00:00.000Z",
      },
    ],
  };
  const pruned = pruneLedger(ledger, urls);
  assert.deepEqual(
    pruned.entries.map((entry) => entry.url),
    ["https://b.example/two"],
  );
  assert.deepEqual(pruned.hosts, []);

  const dir = mkdtempSync(join(tmpdir(), "unrom-observed-"));
  const path = join(dir, "observed-health.json");
  try {
    await writeObservedLedger(path, pruned);
    assert.deepEqual(await readObservedLedger(path), pruned);
    assert.match(readFileSync(path, "utf8"), /\n$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
