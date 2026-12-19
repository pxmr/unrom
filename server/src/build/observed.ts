import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

import { z } from "zod";

import {
  classifyObserved,
  hostOf,
  pool,
  type ObservedState,
  type Probe,
} from "./probe.ts";

// Persistent verification state for observed citations. A source-published URL
// is evidence until a page disappears; probing every URL on every refresh is
// impolite and slow, so a budgeted queue revisits URLs oldest-first. Results
// are committed so skipped days, host cooldowns and retries survive runs.

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export const OK_INTERVAL_MS = 7 * DAY_MS;
export const UNREACHABLE_BACKOFF_MS = 6 * HOUR_MS;
export const BLOCKED_BACKOFF_MS = DAY_MS;
export const DEFAULT_ATTEMPTS = 2;
export const DEFAULT_RETRY_DELAY_MS = 500;
export const HOST_CONCURRENCY = 4;
export const PER_HOST_CONCURRENCY = 2;
export const HOST_FAILURE_THRESHOLD = 2;

const observedStateSchema = z.enum(["ok", "dead", "blocked", "unreachable"]);

const entrySchema = z.object({
  url: z.string().min(1),
  state: observedStateSchema,
  httpStatus: z.number().int().nullable(),
  error: z.string().nullable(),
  checkedAt: z.iso.datetime(),
  attempts: z.number().int().positive(),
  nextCheckAt: z.iso.datetime(),
});

const hostSchema = z.object({
  host: z.string().min(1),
  state: z.enum(["blocked", "unreachable"]),
  httpStatus: z.number().int().nullable(),
  error: z.string().nullable(),
  checkedAt: z.iso.datetime(),
  nextCheckAt: z.iso.datetime(),
});

const ledgerSchema = z.object({
  generatedAt: z.iso.datetime().nullable(),
  entries: z.array(entrySchema),
  hosts: z.array(hostSchema),
});

export interface ObservedEntry {
  url: string;
  state: ObservedState;
  httpStatus: number | null;
  error: string | null;
  checkedAt: string;
  attempts: number;
  nextCheckAt: string;
}

export interface ObservedHost {
  host: string;
  state: "blocked" | "unreachable";
  httpStatus: number | null;
  error: string | null;
  checkedAt: string;
  nextCheckAt: string;
}

export interface ObservedLedger {
  generatedAt: string | null;
  entries: ObservedEntry[];
  hosts: ObservedHost[];
}

export interface ObservedOutcome {
  url: string;
  state: ObservedState;
  httpStatus: number | null;
  error: string | null;
  attempts: number;
  retryAfter: string | null;
}

export interface ObservedSelection {
  selected: string[];
  due: number;
  deferred: number;
  blockedHosts: Array<{ entry: ObservedHost; citations: number }>;
}

export function emptyLedger(): ObservedLedger {
  return { generatedAt: null, entries: [], hosts: [] };
}

/** Parse Retry-After as seconds or an HTTP date, capped at a week. */
export function parseRetryAfter(
  value: string | null | undefined,
  now: Date,
): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return Math.min(Number(trimmed) * 1000, 7 * DAY_MS);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  return Math.min(Math.max(0, date - now.getTime()), 7 * DAY_MS);
}

export function nextCheckAt(
  state: ObservedState,
  now: Date,
  retryAfterMs: number | null = null,
): string {
  const wait =
    state === "ok"
      ? OK_INTERVAL_MS
      : state === "dead"
        ? 0
        : state === "blocked"
          ? (retryAfterMs ?? BLOCKED_BACKOFF_MS)
          : UNREACHABLE_BACKOFF_MS;
  return new Date(now.getTime() + wait).toISOString();
}

function hashUrl(url: string): string {
  return createHash("sha256").update(url).digest("hex");
}

/**
 * Pick due URLs for one run. Never-checked and oldest-due URLs come first; a
 * hash tiebreaker spreads hosts across runs instead of slicing sorted URLs
 * into host-shaped windows. Hosts in cooldown are skipped as a group.
 */
export function selectObservedUrls(
  urls: readonly string[],
  ledger: ObservedLedger,
  now: Date,
  budget: number,
): ObservedSelection {
  const nowMs = now.getTime();
  const entries = new Map(ledger.entries.map((entry) => [entry.url, entry]));
  const hosts = new Map(ledger.hosts.map((entry) => [entry.host, entry]));
  const hostCounts = new Map<string, number>();
  for (const url of urls) {
    const host = hostOf(url);
    hostCounts.set(host, (hostCounts.get(host) ?? 0) + 1);
  }

  const blockedHosts = [...hosts.values()]
    .filter((entry) => Date.parse(entry.nextCheckAt) > nowMs)
    .filter((entry) => hostCounts.has(entry.host))
    .map((entry) => ({
      entry,
      citations: hostCounts.get(entry.host) ?? 0,
    }))
    .sort((a, b) => a.entry.host.localeCompare(b.entry.host));

  const due: Array<{ url: string; entry: ObservedEntry | undefined }> = [];
  let deferred = 0;
  for (const url of urls) {
    const host = hostOf(url);
    const hostState = hosts.get(host);
    if (hostState && Date.parse(hostState.nextCheckAt) > nowMs) {
      deferred++;
      continue;
    }
    const entry = entries.get(url);
    if (entry && Date.parse(entry.nextCheckAt) > nowMs) continue;
    due.push({ url, entry });
  }

  due.sort((a, b) => {
    const dueA = a.entry ? Date.parse(a.entry.nextCheckAt) : -Infinity;
    const dueB = b.entry ? Date.parse(b.entry.nextCheckAt) : -Infinity;
    if (dueA !== dueB) return dueA - dueB;
    const checkedA = a.entry ? Date.parse(a.entry.checkedAt) : -Infinity;
    const checkedB = b.entry ? Date.parse(b.entry.checkedAt) : -Infinity;
    if (checkedA !== checkedB) return checkedA - checkedB;
    return hashUrl(a.url).localeCompare(hashUrl(b.url));
  });

  return {
    selected: due
      .slice(0, Math.max(0, Math.trunc(budget)))
      .map(({ url }) => url),
    due: due.length,
    deferred,
    blockedHosts,
  };
}

function entryFromOutcome(outcome: ObservedOutcome, now: Date): ObservedEntry {
  const retryAfterMs = parseRetryAfter(outcome.retryAfter, now);
  return {
    url: outcome.url,
    state: outcome.state,
    httpStatus: outcome.httpStatus,
    error: outcome.error,
    checkedAt: now.toISOString(),
    attempts: outcome.attempts,
    nextCheckAt: nextCheckAt(outcome.state, now, retryAfterMs),
  };
}

function hostFromOutcome(
  host: string,
  outcome: ObservedOutcome,
  now: Date,
): ObservedHost {
  return {
    host,
    state: outcome.state === "blocked" ? "blocked" : "unreachable",
    httpStatus: outcome.httpStatus,
    error: outcome.error,
    checkedAt: now.toISOString(),
    nextCheckAt: nextCheckAt(
      outcome.state,
      now,
      parseRetryAfter(outcome.retryAfter, now),
    ),
  };
}

export interface ProbeObservedOptions {
  now: Date;
  probe: (url: string) => Promise<Probe>;
  sleep?: (ms: number) => Promise<void>;
  maxAttempts?: number;
  retryDelayMs?: number;
  hostConcurrency?: number;
  perHostConcurrency?: number;
  hostFailureThreshold?: number;
}

export interface ProbeObservedResult {
  ledger: ObservedLedger;
  outcomes: ObservedOutcome[];
  skipped: string[];
}

async function probeWithRetry(
  url: string,
  options: ProbeObservedOptions,
): Promise<ObservedOutcome> {
  const maxAttempts = Math.max(
    1,
    Math.trunc(options.maxAttempts ?? DEFAULT_ATTEMPTS),
  );
  const retryDelayMs = Math.max(
    0,
    options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS,
  );
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let last: Probe = { status: null, error: "not probed" };
  let state: ObservedState = "unreachable";
  let attempts = 0;
  for (; attempts < maxAttempts; attempts++) {
    last = await options.probe(url);
    state = classifyObserved(last);
    if (state !== "unreachable" || attempts + 1 >= maxAttempts) break;
    if (retryDelayMs > 0) await sleep(retryDelayMs * (attempts + 1));
  }
  return {
    url,
    state,
    httpStatus: last.status,
    error: last.error,
    attempts: attempts + 1,
    retryAfter: last.retryAfter ?? null,
  };
}

/**
 * Probe one selected batch. A host that repeatedly blocks or fails is put in
 * cooldown and the remaining URLs on that host are skipped for this run.
 */
export async function probeObserved(
  ledger: ObservedLedger,
  selected: readonly string[],
  options: ProbeObservedOptions,
): Promise<ProbeObservedResult> {
  const now = options.now;
  const entries = new Map(ledger.entries.map((entry) => [entry.url, entry]));
  const hosts = new Map(ledger.hosts.map((entry) => [entry.host, entry]));
  const outcomes: ObservedOutcome[] = [];
  const skipped: string[] = [];
  const hostBlocked = new Set<string>();
  const blockedCounts = new Map<string, number>();
  const unreachableCounts = new Map<string, number>();
  const groups = new Map<string, string[]>();
  for (const url of selected) {
    const host = hostOf(url);
    const group = groups.get(host);
    if (group) group.push(url);
    else groups.set(host, [url]);
  }
  const threshold = Math.max(
    1,
    Math.trunc(options.hostFailureThreshold ?? HOST_FAILURE_THRESHOLD),
  );

  await pool(
    [...groups.entries()],
    Math.max(1, options.hostConcurrency ?? HOST_CONCURRENCY),
    ([host, urls]) => {
      // An expired host cooldown is cleared when that host is retried; a new
      // block/failure will install a fresh cooldown.
      hosts.delete(host);
      return pool(
        urls,
        Math.max(1, options.perHostConcurrency ?? PER_HOST_CONCURRENCY),
        async (url) => {
          if (hostBlocked.has(host)) {
            skipped.push(url);
            return;
          }
          const outcome = await probeWithRetry(url, options);
          outcomes.push(outcome);
          entries.set(url, entryFromOutcome(outcome, now));
          if (outcome.state === "ok" || outcome.state === "dead") {
            blockedCounts.set(host, 0);
            unreachableCounts.set(host, 0);
            hosts.delete(host);
            hostBlocked.delete(host);
          } else if (outcome.state === "blocked") {
            unreachableCounts.set(host, 0);
            const count = (blockedCounts.get(host) ?? 0) + 1;
            blockedCounts.set(host, count);
            if (count >= threshold) {
              hosts.set(host, hostFromOutcome(host, outcome, now));
              hostBlocked.add(host);
            }
          } else {
            blockedCounts.set(host, 0);
            const count = (unreachableCounts.get(host) ?? 0) + 1;
            unreachableCounts.set(host, count);
            if (count >= threshold) {
              hosts.set(host, hostFromOutcome(host, outcome, now));
              hostBlocked.add(host);
            }
          }
        },
      );
    },
  );

  return {
    ledger: sortLedger({
      generatedAt: ledger.generatedAt,
      entries: [...entries.values()],
      hosts: [...hosts.values()],
    }),
    outcomes: outcomes.sort((a, b) => a.url.localeCompare(b.url)),
    skipped: skipped.sort(),
  };
}

function sortLedger(ledger: ObservedLedger): ObservedLedger {
  return {
    generatedAt: ledger.generatedAt,
    entries: [...ledger.entries].sort((a, b) => a.url.localeCompare(b.url)),
    hosts: [...ledger.hosts].sort((a, b) => a.host.localeCompare(b.host)),
  };
}

/** Drop entries for citations no longer present in the current snapshots. */
export function pruneLedger(
  ledger: ObservedLedger,
  urls: readonly string[],
): ObservedLedger {
  const currentUrls = new Set(urls);
  const currentHosts = new Set(urls.map(hostOf));
  return sortLedger({
    generatedAt: ledger.generatedAt,
    entries: ledger.entries.filter((entry) => currentUrls.has(entry.url)),
    hosts: ledger.hosts.filter((entry) => currentHosts.has(entry.host)),
  });
}

export async function readObservedLedger(
  path: string,
): Promise<ObservedLedger> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return emptyLedger();
    throw error;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `${path}: invalid JSON: ${error instanceof Error ? error.message : error}`,
    );
  }
  const result = ledgerSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`${path}: expected an observed-health ledger`);
  }
  return sortLedger(result.data);
}

export async function writeObservedLedger(
  path: string,
  ledger: ObservedLedger,
): Promise<void> {
  await writeFile(
    path,
    JSON.stringify(sortLedger(ledger), null, 2) + "\n",
    "utf8",
  );
}
