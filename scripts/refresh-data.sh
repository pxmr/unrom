#!/usr/bin/env bash
# Refresh the source snapshots and publish them only if the data changed.
#
# This is repository code, not an installer: it does not create cron jobs,
# systemd units or credentials. Run it manually, or schedule it externally:
#
#   bash scripts/refresh-data.sh              # pull, refresh, commit, push
#   bash scripts/refresh-data.sh --no-push    # commit locally only
#   bash scripts/refresh-data.sh --no-pull    # use the checkout as-is
#   bash scripts/refresh-data.sh --no-commit  # refresh and report, change nothing in git
#
# Requires a clean tracked working tree unless --no-commit, and a git identity
# configured when it commits (the commit is signed off). Partial source failures
# are expected; snapshots that did refresh are still built, tested and published.
# Nothing is committed if the build or tests fail. A completed run writes
# server/dist/refresh-report.json with the ingest result, check exit codes,
# changed files and publish decision.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: bash scripts/refresh-data.sh [--no-pull] [--no-push] [--no-commit]

  --no-pull     Do not run `git pull --rebase` first.
  --no-push     Commit refreshed snapshots locally, but do not push.
  --no-commit   Refresh, build, validate and report without touching git
                (implies --no-push; `npm run refresh` uses this).
  -h, --help    Show this message.

Every completed run writes server/dist/refresh-report.json with the ingest
result, check exit codes, changed files and publish decision.
EOF
}

do_pull=1
do_push=1
do_commit=1
for arg in "$@"; do
  case "$arg" in
    --no-pull) do_pull=0 ;;
    --no-push) do_push=0 ;;
    --no-commit)
      do_commit=0
      do_push=0
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      usage >&2
      exit 2
      ;;
  esac
done

log() {
  printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

cd "$(git rev-parse --show-toplevel)"

started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

# The published-path list lives in TypeScript next to the decisions that use
# it, so the diff classifier and the git commands below cannot drift apart.
mapfile -t snapshot_paths < <(
  node --disable-warning=ExperimentalWarning scripts/refresh-cli.ts snapshot-paths
)
if [ "${#snapshot_paths[@]}" -eq 0 ]; then
  log "could not read the snapshot path list; aborting"
  exit 1
fi

# One refresh at a time, even if the scheduler fires again before this finishes.
if command -v flock >/dev/null 2>&1; then
  exec 9>"${TMPDIR:-/tmp}/unrom-refresh.lock"
  if ! flock -n 9; then
    log "another refresh is already running; exiting"
    exit 0
  fi
fi

# Only publish from a known-clean checkout. Untracked files are left alone.
# A local refresh (--no-commit) runs against whatever the working tree holds.
if [ "$do_commit" = 1 ] && [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  log "tracked working tree is dirty; refusing to refresh"
  exit 1
fi

branch="$(git symbolic-ref --quiet --short HEAD || true)"
if [ "$do_push" = 1 ] && [ "$branch" != "main" ]; then
  log "refusing to push from '${branch:-detached HEAD}'; expected main"
  exit 1
fi

# A local refresh commit and a newer origin refresh cannot be merged: both
# sides rewrite the same snapshot lines. When the local side is only that
# snapshot commit, origin's snapshots are the newer record, so take them and
# refresh again. Anything else is a real conflict for a human.
if [ "$do_pull" = 1 ]; then
  log "pulling $branch"
  if ! git pull --rebase; then
    if [ ! -d "$(git rev-parse --git-path rebase-merge)" ] &&
      [ ! -d "$(git rev-parse --git-path rebase-apply)" ]; then
      log "pull failed; resolve the checkout and retry"
      exit 1
    fi
    log "pull conflicted; checking whether the local commits are snapshots only"
    git rebase --abort
    upstream="$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)"
    if [ -n "$upstream" ] &&
      git diff --name-only "${upstream}...HEAD" |
      node --disable-warning=ExperimentalWarning scripts/refresh-cli.ts snapshot-only; then
      log "taking origin's snapshots and discarding the superseded local refresh"
      git reset --hard "$upstream"
    else
      log "conflict touches code or has no upstream; resolve the checkout and retry"
      exit 1
    fi
  fi
fi

ingest_log="$(mktemp "${TMPDIR:-/tmp}/unrom-ingest.XXXXXX")"
trap 'rm -f "$ingest_log"' EXIT

log "fetching source snapshots"
set +e
npm run ingest 2>&1 | tee "$ingest_log"
ingest_status=${PIPESTATUS[0]}
set -e

refreshed="$(grep -c '^✓' "$ingest_log" || true)"
failed="$(grep -c '^✗' "$ingest_log" || true)"
log "ingest finished: ${refreshed} refreshed, ${failed} failed"

if [ "$ingest_status" -ne 0 ]; then
  if [ -z "$(git status --porcelain -- "${snapshot_paths[@]}")" ]; then
    log "ingest failed and no snapshots changed; aborting"
    exit 1
  fi
  log "ingest had failures; publishing the snapshots that did refresh"
fi

log "checking derived reference URLs"
references_log="$(mktemp "${TMPDIR:-/tmp}/unrom-references.XXXXXX")"
observed_log="$(mktemp "${TMPDIR:-/tmp}/unrom-observed.XXXXXX")"
trap 'rm -f "$ingest_log" "$references_log" "$observed_log"' EXIT
set +e
npm run check:references --workspace server 2>&1 | tee "$references_log"
references_status=${PIPESTATUS[0]}
set -e
if [ "$references_status" -ne 0 ]; then
  log "reference check failed; keeping the previous overrides"
fi

log "checking observed reference URLs"
set +e
npm run check:observed --workspace server 2>&1 | tee "$observed_log"
observed_status=${PIPESTATUS[0]}
set -e
if [ "$observed_status" -ne 0 ]; then
  log "observed reference check failed; a citation no longer resolves"
fi

vendor_log="$(mktemp "${TMPDIR:-/tmp}/unrom-vendor.XXXXXX")"
trap 'rm -f "$ingest_log" "$references_log" "$observed_log" "$vendor_log"' EXIT

log "refreshing vendor support dates"
set +e
npm run vendor:support 2>&1 | tee "$vendor_log"
vendor_fetch_status=${PIPESTATUS[0]}
set -e
if [ "$vendor_fetch_status" -ne 0 ]; then
  log "vendor support fetch failed; keeping the previous snapshot"
fi

log "refreshing roster commit dates"
set +e
npm run roster:updates
roster_fetch_status=$?
set -e
if [ "$roster_fetch_status" -ne 0 ]; then
  log "roster update fetch failed; keeping the previous snapshot"
fi

# Keep the committed reports Prettier-clean for `npm run verify`.
for report in server/observed-health.json server/reference-overrides.json server/roster-updates.json server/source-health.json server/vendor-support.json; do
  if [ -f "$report" ]; then
    npx --no-install prettier --write "$report" >/dev/null
  fi
done

log "rebuilding the dataset"
npm run build:data

log "writing vendor support match report"
npm run vendor:report

log "regenerating the coverage doc"
npm run coverage:report

log "running accuracy audit"
npm run accuracy:audit

log "validating"
npm run verify

log "checking source health"
set +e
npm run check:sources
health_status=$?
set -e
if [ "$health_status" -ne 0 ]; then
  log "source health check failed; the snapshots that refreshed are still published"
fi

log "checking vendor support freshness"
set +e
npm run check:vendor-support
vendor_status=$?
set -e
if [ "$vendor_status" -ne 0 ]; then
  log "vendor support check failed; the page shows the snapshot's checked date"
fi

log "checking install guide links"
set +e
npm run check:install-guides
guides_status=$?
set -e
if [ "$guides_status" -ne 0 ]; then
  log "install guide check failed; a linked guide no longer resolves"
fi

# A dead citation, a quiet source, a stale vendor snapshot and a dead install
# guide are all failures worth a non-zero exit, so the scheduler can tell a
# complete refresh from one that published bad claims. The order matters: the
# last failing check decides the reported status (scripts/refresh-decisions.ts).
write_report() {
  local committed="$1" pushed="$2" status=0 commit_allowed=false
  if [ "$do_commit" = 1 ]; then
    commit_allowed=true
  fi
  node --disable-warning=ExperimentalWarning scripts/refresh-cli.ts report <<EOF || status=$?
{
  "startedAt": "$started_at",
  "ingest": { "refreshed": $refreshed, "failed": $failed, "code": $ingest_status },
  "checks": [
    { "name": "sources", "code": $health_status },
    { "name": "observed", "code": $observed_status },
    { "name": "vendor", "code": $vendor_status },
    { "name": "guides", "code": $guides_status }
  ],
  "commitAllowed": $commit_allowed,
  "committed": $committed,
  "pushed": $pushed
}
EOF
  return "$status"
}

if [ -z "$(git status --porcelain -- "${snapshot_paths[@]}")" ]; then
  log "no snapshot changes; nothing to commit"
  write_report false false
  exit $?
fi

if [ "$do_commit" = 0 ]; then
  log "changed files"
  git status --short -- "${snapshot_paths[@]}"
  log "refresh complete; nothing committed (--no-commit)"
  write_report false false
  exit $?
fi

log "committing data changes"
git add -- "${snapshot_paths[@]}"
git commit -s -m "chore(data): refresh source snapshots" -- "${snapshot_paths[@]}"

if [ "$do_push" = 1 ]; then
  log "pushing"
  git push
  log "published; the images workflow will build and the edge host will deploy"
  pushed=true
else
  log "commit created; push skipped (--no-push)"
  pushed=false
fi

if [ "$health_status" -ne 0 ]; then
  log "published, but at least one source is stale or unreachable (see above)"
fi
if [ "$observed_status" -ne 0 ]; then
  log "published, but at least one observed citation no longer resolves (see above)"
fi
if [ "$vendor_status" -ne 0 ]; then
  log "published, but the vendor-support snapshot is stale or malformed (see above)"
fi
if [ "$guides_status" -ne 0 ]; then
  log "published, but a linked install guide no longer resolves (see above)"
fi
write_report true "$pushed"
exit $?
