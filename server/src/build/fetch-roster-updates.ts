import { readFile, writeFile } from "node:fs/promises";

import {
  ROSTER_REPOS,
  rosterCommitFeed,
  rosterCommitPage,
  type RosterUpdateEntry,
  type RosterUpdatesSnapshot,
} from "../data/roster-repos.ts";
import { ROSTER_UPDATES_PATH } from "../paths.ts";
import { fetchWithTimeout, mapLimit } from "../ingest/fetch/util.ts";

async function readPrevious(): Promise<RosterUpdatesSnapshot | null> {
  try {
    return JSON.parse(
      await readFile(ROSTER_UPDATES_PATH, "utf8"),
    ) as RosterUpdatesSnapshot;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

function commitDate(raw: string): string | null {
  const entry = raw.match(/<entry\b[\s\S]*?<updated>([^<]+)<\/updated>/);
  const updated = entry?.[1] ?? raw.match(/<updated>([^<]+)<\/updated>/)?.[1];
  if (!updated) return null;
  const parsed = new Date(updated);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

const previous = await readPrevious();
const attempts = await mapLimit(
  Object.entries(ROSTER_REPOS),
  6,
  async ([romId, spec]) => {
    const feed = rosterCommitFeed(spec);
    const page = rosterCommitPage(spec);
    try {
      const response = await fetchWithTimeout(feed, {
        headers: { accept: "application/atom+xml" },
      });
      if (!response.ok) {
        throw new Error(`${feed}: ${response.status} ${response.statusText}`);
      }
      const date = commitDate(await response.text());
      if (!date) throw new Error(`${feed}: no commit date in Atom feed`);
      const entry: RosterUpdateEntry = {
        repo: spec.repo,
        url: page,
        updatedAt: date,
        checkedAt: new Date().toISOString(),
      };
      return { romId, entry, error: null };
    } catch (error) {
      return {
        romId,
        entry: previous?.entries[romId] ?? null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
);

const entries: Record<string, RosterUpdateEntry> = {};
const failures: string[] = [];
for (const attempt of attempts) {
  if (attempt.error) failures.push(`${attempt.romId}: ${attempt.error}`);
  if (attempt.entry) entries[attempt.romId] = attempt.entry;
}
const sortedEntries = Object.fromEntries(
  Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)),
);
const snapshot: RosterUpdatesSnapshot = {
  generatedAt: new Date().toISOString(),
  entries: sortedEntries,
};
await writeFile(
  ROSTER_UPDATES_PATH,
  JSON.stringify(snapshot, null, 2) + "\n",
  "utf8",
);

for (const failure of failures) console.error(`✗ roster update: ${failure}`);
console.log(
  `Roster updates: ${Object.keys(sortedEntries).length}/${attempts.length} source(s) have an upstream commit date; ${failures.length} failed`,
);

if (failures.length > 0) process.exit(1);
