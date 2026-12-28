# Self-hosting unrom

Run the API, the web app and the data pipeline from this repository. For what
unrom is and where the data lives, see the [README](./README.md); for the
pipeline and the endpoints, see [`server/README.md`](./server/README.md).

## Repository layout

| Path        | What                                                        |
| ----------- | ----------------------------------------------------------- |
| `data/`     | Raw per-source snapshots (source of truth, not hand-edited) |
| `server/`   | Pipeline (ingest → normalize → SQLite) and the REST API     |
| `web/`      | React Router SSR app that views the data                    |
| `contract/` | Shared, type-only API DTOs                                  |
| `deploy/`   | Container + reverse-proxy deployment                        |

## Docker

Requires Docker with the compose plugin.

```sh
docker compose -f deploy/compose.yaml up -d --build
```

This builds the database + exports from `data/` (the `data` service), then runs:

- **API**: `http://127.0.0.1:3000`
- **Web**: `http://127.0.0.1:3001`

Both are bound to localhost; put a reverse proxy in front. An optional Caddy is
included:

```sh
docker compose -f deploy/compose.yaml --profile proxy up -d --build
```

See `deploy/Caddyfile` for the routes (`/api/*` → API, everything else → web).

## Refreshing the data

Normal flow: fetch, rebuild and validate locally, then review and commit the
snapshot diff. `npm run refresh` runs the same wrapper the scheduler uses, with
commit and push turned off, so there is one refresh implementation.

```sh
npm run refresh        # ingest → checks → build → verify → prints changed files
git diff --stat data/  # review what the sources changed
git add data/ server/reference-overrides.json server/source-health.json server/vendor-support.json
git commit -s -m "chore(data): refresh source snapshots"
git push               # images.yml builds, the edge host deploys
```

It exits non-zero while a source is stale or unreachable, even though everything
that did refresh was built and validated. The finding names the source, the last
success and the last error, so a source that has been down for a week cannot pass
for a project that stopped shipping builds.

Or rebuild from the existing snapshots without touching the network:

```sh
docker compose -f deploy/compose.yaml run --rm data
```

### Unattended refresh

`scripts/refresh-data.sh` is the wrapper for cron, a systemd timer or a remote
job. Nothing installs it; schedule it yourself:

```sh
bash scripts/refresh-data.sh             # pull, ingest, build, verify, commit, push
bash scripts/refresh-data.sh --no-push   # commit locally only
bash scripts/refresh-data.sh --no-commit # refresh and report, touch no git state
```

It refuses a dirty tracked tree unless `--no-commit` is given, tolerates partial
source failures, and commits only `data/`, `server/reference-overrides.json`,
`server/source-health.json` and `server/vendor-support.json`. Partial ingest
still has to pass the build and `npm run verify` before anything is committed.
Pushes must come from `main`, and git identity must be configured because
commits are signed off.

Every completed run writes `server/dist/refresh-report.json`: ingest counts,
each check's exit code, the changed snapshot files, the publish reason
(`unchanged`, `no-commit` or `committed`), whether the commit was pushed, and
the aggregate status. The decisions behind it — which paths are publishable,
whether a diff is snapshot-only, and how check failures aggregate — live in
`scripts/refresh-decisions.ts` and are unit tested with fixtures.

`check:sources` runs after `verify` and compares `server/source-health.json` with
the registry: a source whose last attempt failed, or whose last success is older
than `SOURCE_MAX_AGE_DAYS` (7 by default), makes the run exit non-zero after the
commit and push. A dead host is therefore reported on the next scheduled run
instead of being discovered weeks later, while the data that did refresh still
ships.

`check:observed` runs before the build and re-probes a rotating window of the
citations the sources published themselves (100 per run, advancing daily). A
404/410 fails the run and names the ROM and codename, because a dead citation is
a false claim. It does not block publishing: the refresh commits what it built
and exits non-zero, so the scheduler can tell a complete refresh from one that
needs a citation fixed.

Example schedule (not installed by the repo):

```cron
17 3 * * * cd /srv/unrom && bash scripts/refresh-data.sh >>/var/log/unrom-refresh.log 2>&1
```

`flock` is used when available so overlapping runs exit instead of racing.

Each build also writes `server/dist/registry-report.json`: source-reported names
for uncurated devices (candidates), conflicts where sources disagree, and
per-vendor coverage. Use it to grow the curated registry incrementally:

```sh
npm run registry:suggest            # list vendors with candidate counts
npm run registry:suggest -- asus    # paste-ready entries for one vendor
```

### Production (image publishing)

- **Images** (`.github/workflows/images.yml`): on pushes to `main` (docs-only
  changes are skipped) and manual runs, builds and publishes
  `ghcr.io/<owner>/unrom-api` and `unrom-web` tagged with the commit SHA and
  `latest`. Tests and typechecks run in CI (`.github/workflows/ci.yml`); run
  `npm run verify` locally, or `npm run verify:all` to include the browser
  suite.
- **Deploy is pull-based**: the edge host's `edge-apps` timer pulls the images
  and recreates `api`/`web` health-gated, rolling back a failed apply. No SSH
  credentials or inbound access. `git pull` is only needed when the compose file
  or Caddyfile changes.
- **Refresh data**: `npm run refresh` for the reviewed local flow, or
  `scripts/refresh-data.sh` when scheduled. Pushes to `main` build and deploy the
  images; there is no GitHub refresh job.

Server bootstrap:

```sh
git clone <repository-url> /srv/unrom
cd /srv/unrom
docker compose -f deploy/compose.yaml --profile proxy --profile deploy up -d --build
```

Rollback: revert the image pins in `deploy/compose.yaml` (or point
`UNROM_API_IMAGE` and `UNROM_WEB_IMAGE` at previous image refs) and restart.

## Without Docker

Node 22.18+ (24 recommended, see `.nvmrc`):

```sh
npm install
npm run build:data   # normalize + build SQLite + export JSON
npm run api          # API on :3000
npm run build        # web build (SSR)
npm run start --workspace web   # web on :3001
```

Environment variables are documented in `.env.example`. The web server proxies
`/api` to `API_URL` (default `http://127.0.0.1:3000`), so it needs no reverse
proxy to serve the app.

## License

- **Code**: AGPL-3.0-only ([`LICENSE`](./LICENSE)).
- **Data & exports**: ODbL-1.0 ([`DATA_LICENSE`](./DATA_LICENSE)); source
  attribution in [`ATTRIBUTION.md`](./ATTRIBUTION.md).
