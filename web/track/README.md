# track

A first-party pageview beacon: a low-level probe of the browser, not an
analytics product. It reports facts and identifiers; what to do with them is the
collector's business.

## Install

```html
<script
  defer
  src="/track.js"
  data-endpoint="/track"
  data-domains="unrom.com"
></script>
```

| Attribute        | Default  | Meaning                                     |
| ---------------- | -------- | ------------------------------------------- |
| `data-endpoint`  | `/track` | Where the beacon is POSTed                  |
| `data-domains`   | any      | Comma-separated hostnames allowed to report |
| `data-namespace` | `track`  | Prefix for storage keys                     |

One event is sent per committed URL change, as JSON:

```json
{
  "v": 1,
  "path": "/devices",
  "query": "?q=pixel",
  "title": "…",
  "referrer": "…",
  "screen": "390x844",
  "language": "en-GB",
  "nav": "push",
  "elapsed": 1200,
  "tab": "…",
  "visit": "…"
}
```

## Fields

Every fact is a field in `registry.ts`, selected at build time. A field that is
not selected is not bundled: the served file contains no code that reads it.

| Field      | Privacy | Payload    | Notes                                                              |
| ---------- | ------- | ---------- | ------------------------------------------------------------------ |
| `path`     | none    | `path`     | `location.pathname`                                                |
| `query`    | none    | `query`    | `location.search`, `?` included                                    |
| `title`    | none    | `title`    | Document title                                                     |
| `referrer` | none    | `referrer` | Document referrer                                                  |
| `screen`   | none    | `screen`   | `390x844`                                                          |
| `language` | none    | `language` | `navigator.language`                                               |
| `nav`      | none    | `nav`      | `load`, `reload`, `traverse`, `push`, `replace`, `restore`         |
| `elapsed`  | none    | `elapsed`  | ms since navigation start                                          |
| `tab`      | storage | `tab`      | Random per document, in `sessionStorage`                           |
| `visit`    | storage | `visit`    | Shared by open tabs via `BroadcastChannel`; ends with the last tab |

`visit` is not a timer: a tab asks other tabs for the open visit and adopts it,
or mints one. Nothing survives the last tab, so a restart is a new visit, and
there is no persistent identifier.

## Build

```sh
npm run build:track -- --fields path,title,visit
```

Default selection (`DEFAULT_FIELDS`) is what unrom ships. The build validates
names and dependencies, generates an entry importing only the selected fields,
bundles with esbuild, enforces the 4 KB gzip budget and writes:

- `public/track.js` — the artifact to serve (git-ignored)
- `track/manifest.json` — fields, privacy classes, sizes, sha256 (git-ignored)

The build prints a privacy line derived from the field table, which is the text
the site's legal page should carry.

## Tests

- `npm run test:track` — one test per field and the selection/validation rules.
- `e2e/tracker.spec.ts` — navigation kinds, dedupe, cross-tab visit, domain
  gate, endpoint validation, against the built artifact.

The controller with its own opinions — bots, geography, retention, forwarding —
belongs to the server, not this file.
