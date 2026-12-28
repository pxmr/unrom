# unrom server

Node API that turns the raw ROM data in `../data` into a device → ROM index.

> Status: **in progress**: ingest, normalize, build and the read-only REST API
> work end to end, and every registered source is normalized. JSON sources use the
> config-driven adapter in `src/sources/`; irregular shapes have dedicated
> parsers alongside it (LineageOS and Evolution X use a two-stage fetch of
> per-device files; iodéOS is codename-only because its GitLab API is behind an
> anti-bot challenge). `/e/OS` snapshots are **frozen**: its GitLab releases
> repo is no longer publicly readable, so they are no longer re-fetched.
> `src/db/schema.ts` is the source of truth for the tables.

## Pipeline

1. **Ingest**: fetchers in `src/ingest/fetch/`, registered in
   `src/ingest/sources.ts`, write raw, per-ROM files to `../data` (override with
   `DATA_DIR`). Raw data is the source of truth and is never rewritten by the
   build. Each run also records per-source fetch health in
   `server/source-health.json`, because a snapshot says what a source last said,
   not whether the pipeline can still reach it.
2. **Normalize**: adapters in `src/sources/` parse each source's own shape into
   the canonical `NormalizedRomDevice` records (validated with Zod), written to
   `dist/normalized.ndjson`.
3. **Build DB**: read the normalized records, add the Play catalogue snapshot
   (`data/play-devices.csv`), resolve devices/ROMs, and write
   `dist/unrom.sqlite`. The DDL is generated from `src/db/schema.ts` (the single
   source of truth) and written to `dist/schema.sql` for the exports. Offline
   and reproducible; no network.
4. **Export**: emit `dist/unrom.json` from the DB.
5. **API**: read SQLite only, never fetch at request time.

Fetching and DB-building are separate commands: different failure modes, and
the build step must stay runnable without the network.

```
npm run ingest                       # fetch every source (from repo root)
npm run ingest -- arrowos havocos    # fetch specific sources only
npm run build:data                   # normalize + build SQLite + export JSON
npm run check:references             # record dead derived references
npm run check:observed               # probe due observed URLs from the ledger
npm run roster:updates               # read upstream roster commit dates
npm run vendor:report                # vendor-support match and near-miss report
npm run check:sources                # fail on a source that stopped refreshing
npm run accuracy:audit               # provenance checks + review sample manifest
npm run accuracy:verify              # also verify samples against live APIs
npm run test                         # source coverage + dataset invariants
```

`normalize` fails if any source parses to zero records (unless listed in
`ALLOWED_EMPTY_FILES`), so a changed upstream shape breaks the build instead of
silently dropping data. The fetch guard (`snapshotProblem`) applies the same
rule before writing: a snapshot missing a fact declared in `COMPLETE_FIELDS`
on any built record is rejected and the previous snapshot is kept. The tests
repeat the checks offline: every fact in `EXPECTED_FIELDS` must still parse,
and every built record must carry every fact in `COMPLETE_FIELDS`, so a moved
field, reworded sentence or partial fetch fails instead of publishing a
`null` or incomplete row.

`check:references` probes every derived reference URL plus one sample URL per
host. A 404/410 is recorded as dead and the build drops that citation; blocked
or timed-out requests stay unverified and are left in place. Results are written
to `server/reference-overrides.json`. A dead host is reported because every
citation from it needs review.

`check:observed` re-probes the URLs the sources published themselves. It keeps
per-URL verification state in `server/observed-health.json` and probes
`OBSERVED_SAMPLE` due URLs per run (100 by default), oldest first, with a hash
tiebreaker that spreads hosts across runs instead of probing a contiguous
slice. One host refusing automated checks does not stall the rest: after
repeated 401/403/429/451 responses or unreachable results, that host enters a
retry cooldown and the run moves on. A 404/410 fails the run, names the ROM and
codename, and is dropped from the built dataset while the raw snapshot stays
intact; blocked and unreachable citations stay published and are retried
later.

`accuracy:audit` rebuilds the raw snapshots and checks the published dataset
against them: every mapping must trace to a normalized record or a curated rule
with matching wording, dates must be internally consistent, device names must
match the registry or Play catalogue, citations must not be known dead, and
relock `verifiedAt` must match the source read date. It writes
`server/dist/accuracy-report.json` with coverage metrics and a deterministic
sample manifest across every field and source class for human review. Strict
contradictions fail the run; known gaps (name gaps, unprobed citations, one
uncited mapping) are reported as warnings. Citations on documented blocked
hosts (XDA returns 403 to automated checks; see
`server/src/data/observed-exceptions.ts`) are reported as tracked exceptions,
not unresolved warnings. `ACCURACY_SAMPLE` sets samples per stratum (default 8). `accuracy:verify` (or `ACCURACY_LIVE=1`) additionally
re-fetches the live endpoints behind supported samples (LineageOS, Lunaris,
BaikalOS, Halogen OS, crDroid, AlphaDroid, DerpFest, LineageOS for microG,
Project PixelAge) and fails on a value mismatch; it is not part of CI or the
offline refresh because it depends on upstream availability. Claims that cannot
be checked automatically are reviewed manually in `server/accuracy-reviews.json`;
each entry stores a hash of the claim, so a changed value expires its review.

`check:sources` reads `server/source-health.json` and fails when a source's last
attempt failed, when it has never returned data, or when its last success is
older than `SOURCE_MAX_AGE_DAYS` (7 by default). It fetches nothing: `ingest`
writes the record, and the scheduled refresh runs the check after the ingest
that produced it. A source that has been down for a week therefore fails the run
instead of looking like a project that stopped shipping builds.

`dist/` is a derived artifact and is gitignored; `../data` remains the immutable
source of truth.

## Stack

- Node 22.18+ + TypeScript (run directly via type stripping; images pin Node 24)
- Hono (`@hono/node-server`) for the HTTP API
- Drizzle ORM + better-sqlite3 (SQLite)
- Zod for validating normalized records
- REST / JSON

> `better-sqlite3` ships no types and `@types/better-sqlite3` is still on 9.x
> while the runtime is 13.x. The API surface we use is unchanged across those
> versions, so the mismatch is cosmetic; `skipLibCheck` covers it. Revisit (add
> a local `.d.ts` augmentation) if we adopt a v13-only API.

## Tables

| Table             | Purpose                                           |
| ----------------- | ------------------------------------------------- |
| `roms`            | One row per ROM/OS (`id`, `name`, `status`)       |
| `devices`         | One row per `(vendor, codename)` device (`name`)  |
| `rom_devices`     | The many-to-many edge (`reference_url`)           |
| `device_variants` | Build targets that cover each other               |
| `registry`        | Curated `(vendor, codename)` names and provenance |
| `aliases`         | Alternate codenames resolving to a device         |
| `meta`            | Snapshot metadata (`generatedAt`, `contentHash`)  |

Search uses `instr` for literal substring matching (`LIKE` would treat `%` and
`_` as wildcards), covers codename, every curated model name, vendor, and
aliases, and ranks devices by variant-inclusive ROM count. An FTS5 index can be
added when the dataset is large enough to need it.

The DB is a **derived artifact**, rebuildable from `../data` at any time, so
the schema can change freely.

## Endpoints

```
GET /api/health                   → { ok: true }
GET /api/meta                     → { generatedAt, contentHash }
GET /api/summary                  → Summary (counts + top devices)
GET /api/brands                   → BrandSummary[]
GET /api/devices?q=&vendor=&letter=&hasRoms=&sort=&limit=&offset=&all=
                                  → BrowseDevice[] + x-total-count
GET /api/devices/letters          → LetterSummary[]
GET /api/devices/:vendor/:codename → DeviceDetail | 404
GET /api/bootloader-policies      → BootloaderPolicy[]
GET /api/bootloader-policies/:vendor → BootloaderPolicy | 404
GET /api/search?q=                → SearchResponse
GET /api/registry?q=&vendor=      → RegistryEntry[]
GET /api/roms                     → RomDetail[] (all catalogued ROMs, incl. 0-device)
GET /api/roms/summary             → RomSummary[]
GET /api/roms/:id                 → RomDetail | 404
GET /api/data                     → Mapping[]
GET /api/openapi.json             → OpenAPI 3.1 document
GET/HEAD /api/export/json         → dist/unrom.json (streamed attachment, ETag)
GET/HEAD /api/export/sqlite       → dist/unrom.sqlite (streamed attachment, ETag)
```

Run it with `npm run dev --workspace server` (watch) or `npm run api` (from the
repo root).
Listens on `127.0.0.1:$PORT` (default 3000); override `PORT`, `DB_PATH`, `OUT_DIR`.

The API response shapes are frozen in the shared `@unrom/contract` workspace
(`../contract`), which both this server and the web client import. The web
client targets that contract, so the frontend can be built against mock data
and switched over later.

## Export

Generated by `npm run build:data` into `dist/`:

- **SQLite**: `dist/unrom.sqlite` (single file; zip adds nothing).
- **JSON**: `dist/unrom.json`, compressed at the transport layer
  (`Content-Encoding: gzip`), not shipped as a `.zip`. Browsers decode it
  transparently.
- A `.zip` bundle is only for shipping multiple artifacts together
  (`unrom.sqlite` + `LICENSE` + `ATTRIBUTION` + `schema.sql`).
- Both exports carry the snapshot timestamp (`meta.generatedAt`).

Both files are served by the API as attachments
(`GET /api/export/json`, `GET /api/export/sqlite`) and linked from the web
header menu and the `/data` page.

## License

- **Code**: AGPL-3.0-only ([`../LICENSE`](../LICENSE)).
- **Data & exports**: ODbL-1.0 ([`../DATA_LICENSE`](../DATA_LICENSE)); source
  attribution in [`../ATTRIBUTION.md`](../ATTRIBUTION.md).
- Contributions are accepted under those terms and require a DCO sign-off
  ([`../DCO`](../DCO), [`../CONTRIBUTING.md`](../CONTRIBUTING.md)).
