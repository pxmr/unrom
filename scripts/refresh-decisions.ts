// Decisions the refresh script makes. Pure functions so they can be tested
// without running a refresh, plus the publish-path list the shell asks for so
// the classifier and the git commands cannot drift apart.

/** Paths a refresh is allowed to publish. */
export const SNAPSHOT_PATHS = [
  "data/",
  "server/observed-health.json",
  "server/reference-overrides.json",
  "server/roster-updates.json",
  "server/source-health.json",
  "server/vendor-support.json",
  // Generated from the snapshots by the refresh. Kept in this list so the
  // snapshot-only conflict rule covers the whole refresh commit: a doc that
  // re-renders from the newer snapshots is superseded with them, not a
  // conflict for a human.
  "docs/coverage.md",
] as const;

export function isSnapshotPath(file: string): boolean {
  return SNAPSHOT_PATHS.some((path) =>
    path.endsWith("/") ? file.startsWith(path) : file === path,
  );
}

/**
 * True when the diff is non-empty and touches only published snapshots. A
 * refresh commit and a newer origin refresh cannot be merged, so this is what
 * lets the pull replace a superseded local refresh instead of failing.
 */
export function snapshotOnly(files: readonly string[]): boolean {
  return files.length > 0 && files.every(isSnapshotPath);
}

export interface RefreshCheck {
  name: string;
  code: number;
}

/**
 * The exit code the refresh reports. Later checks override earlier ones, in
 * the order the script passes them: an observed citation, vendor snapshot or
 * install guide failure outranks the source-health baseline.
 */
export function aggregateStatus(checks: readonly RefreshCheck[]): number {
  let status = 0;
  for (const check of checks) {
    if (check.code !== 0) status = check.code;
  }
  return status;
}

export type PublishReason = "unchanged" | "no-commit" | "committed";

/** What the refresh would publish, before any git command runs. */
export function publishReason(
  changedFiles: readonly string[],
  commitAllowed: boolean,
): PublishReason {
  if (changedFiles.length === 0) return "unchanged";
  return commitAllowed ? "committed" : "no-commit";
}

export interface RefreshReportInput {
  startedAt: string;
  generatedAt: string;
  ingest: { refreshed: number; failed: number; code: number };
  checks: readonly RefreshCheck[];
  changedFiles: readonly string[];
  commitAllowed: boolean;
  committed: boolean;
  pushed: boolean;
  head: string | null;
}

export interface RefreshReport extends Omit<
  RefreshReportInput,
  "commitAllowed"
> {
  reason: PublishReason;
  status: number;
}

/**
 * The machine-readable outcome a scheduler can read. `committed` is taken from
 * the run, not inferred: a `--no-commit` refresh has changed files but no
 * commit, and an unchanged checkout has neither.
 */
export function buildRefreshReport(input: RefreshReportInput): RefreshReport {
  const reason = input.committed
    ? "committed"
    : publishReason(input.changedFiles, input.commitAllowed);
  const { commitAllowed: _commitAllowed, ...rest } = input;
  return {
    ...rest,
    reason,
    status: aggregateStatus(input.checks),
  };
}
