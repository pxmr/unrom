# navprobe

A low-level browser navigation probe: a standalone pageview beacon with
build-time field selection. It reports facts and identifiers; what to do with
them is the collector's business.

The library has no site, endpoint, storage namespace or default field list baked
in. Every deployment supplies its own selection and output path.

## Install

```html
<script
  defer
  src="/navprobe.js"
  data-endpoint="/navprobe"
  data-domains="example.com"
></script>
```

| Attribute        | Default     | Meaning                                     |
| ---------------- | ----------- | ------------------------------------------- |
| `data-endpoint`  | `/navprobe` | Where the beacon is POSTed                  |
| `data-domains`   | any         | Comma-separated hostnames allowed to report |
| `data-namespace` | `navprobe`  | Prefix for storage keys                     |

One event is sent per committed URL change, as JSON:

```json
{
  "v": 1,
  "path": "/docs",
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

Only the fields the build selected appear. Consumers must treat absence as
normal, not as an error.

## Why one event per navigation

Each event is self-contained: the full field set for that moment, with no
reference to an earlier message. That keeps the collector stateless — nothing
has to be stored before ingest, no ordering is required, and a lost beacon
cannot orphan later events. It also fits `sendBeacon`'s fire-and-forget model
and lets any build send any subset of fields without reconstructing context.

The trade only changes with the event rate. At one event per committed URL
change the body is ~250–300 B, a visit sends a couple of kilobytes, and the
headers cost more than the payload. Batching or delta encoding becomes worth
considering when the library gains a second event type (clicks, heartbeats,
vitals) — not for pageviews.

## Modules

- `detect.ts` — when a view happened, in the browser's own vocabulary.
- `extract.ts` — what is true at that view, from the selected fields.
- `transport.ts` — how the event leaves the browser.
- `install.ts` — reads the script tag and wires the three together.
- `ids.ts` — optional identifiers, imported only when a build selects them.

None of them knows the site, and each can change without the others.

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

`visit` is not a timer and stores nothing: a page asks the origin's other open
pages for an open visit and adopts it, or elects one when several start at the
same time. A visit lasts while at least one page holding it is alive, so
reloading the only open page starts a new one; reloading with another page open
keeps the visit, while `tab` changes because a reload is a new document.

Identifier code lives in `ids.ts`, imported only when `tab` or `visit` is
selected; a build with neither contains neither. Because the identifiers live in
memory, no build contains a storage API at all — the artifact cannot write to
the device, which keeps it outside the "storage on terminal equipment" consent
rule.

## Build

```sh
node build.ts --fields path,title,visit --out public/navprobe.js
```

| Flag         | Default      | Meaning                                        |
| ------------ | ------------ | ---------------------------------------------- |
| `--fields`   | required     | Comma-separated field names                    |
| `--out`      | required     | Artifact path                                  |
| `--manifest` | `<out>.json` | Manifest path (fields, privacy, sizes, sha256) |
| `--name`     | `navprobe`   | Banner label in the artifact                   |
| `--budget`   | `4096`       | Gzip budget in bytes; the build fails above it |

The build validates names and dependencies, generates an entry importing only
the selected fields, bundles with esbuild, enforces the budget, writes the
artifact and prints the privacy line implied by the field table — that line is
the text a site's legal page should carry.

Output is deterministic: the same selection produces the same bytes and hash.

## Tests

```sh
npm test          # per-field and selection unit tests
```

Navigation semantics (push, replace, traverse, reload, bfcache), cross-tab visit
adoption and the endpoint round trip are integration concerns: they belong to
the consumer's browser suite, run against the built artifact.

## Not in scope

Bot filtering, geography, retention, forwarding, dashboards, consent UI and
storage of events. The browser reports; the collector decides.

## License

MIT. The copyright line and SPDX identifier are emitted in the artifact's
banner; anyone redistributing the built file must also include the licence text
in [`LICENSE`](./LICENSE).

## Deployment boundary

The library reports; it does not decide identity, sessions or retention. What a
build guarantees, and what a deployment still owes:

- No build contains a storage API. `tab` is a per-document value in memory, and
  `visit` is shared through `BroadcastChannel`, never written to the device.
- No client-side fingerprinting: identifiers are random, and the fields describe
  the view only.
- A build without identifiers is the safest default for a site that cannot ask
  for consent; adding `tab` or `visit` adds a visit identity and belongs in the
  deployment's disclosure.
- Server-side identity (hashed IP and user agent, salt rotation), geography,
  bot filtering, retention and any consent decision belong to the collector.

Consumers should document what their selected fields collect; the build prints
that sentence.
