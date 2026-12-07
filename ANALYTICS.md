# Analytics

One analytics system runs on unrom.com: a self-hosted Umami instance. navprobe
lives in this repository as a standalone library, but is **not deployed** here;
it is being prepared to move to its own repository.

## Pipelines

- **Umami** — self-hosted at `stats.unrom.com`, loaded by its own client script.
  It derives an identity server-side from a salted `IP + UA` hash, sessionises
  on 30 minutes of inactivity, and powers the reports. This is the only
  analytics running on the site.
- **navprobe** — the library in `navprobe/`. It is not served from unrom: no
  script tag in `web/app/root.tsx`, no endpoint in `web/server.ts`, and no build
  step in the web workspace. It has its own `package.json`, lockfile, tests,
  licence and build CLI, so moving it out is a directory move rather than an
  extraction.

If navprobe ever returns as a deployed source, it is a **separate source**: its
counts are never summed with Umami's or with the access logs, and it gets its
own disclosure.

## Identity and consent

What the site does today:

- **No storage on the device.** Umami's client stores nothing (no cookie, no
  `localStorage`); its identity is a salted `IP + UA` hash kept server-side.
- **No client-side fingerprinting.** Identity comes from request metadata; the
  IP is used to derive the country and the hash and is not stored in the
  analytics database.
- **No consent banner is needed**, because nothing is stored on the reader's
  device. What remains is GDPR, not consent: a legitimate-interest assessment,
  accurate disclosure (the legal page), retention limits, and a way to object.

This is the mainstream reading, not a universal one: national authorities
differ, and any change to the list above needs a fresh look.

## If navprobe is deployed

`navprobe/README.md` documents the library's own guarantees (no build stores on
the device; identifiers are in-memory). A deployment selects its fields at build
time, and that selection is its disclosure:

- a build without identifiers is the storage-free default;
- `tab` and `visit` add in-memory visit identity, which the disclosure must
  mention;
- anything that stores on the device re-opens the consent question.

## Retention

- Umami events: 12 months, enforced by the retention job.
- Access logs: up to 30 days.
- navprobe: not deployed, and stores nothing.

## Open decisions

- Whether navprobe becomes its own analytics ingest, and if so its identity
  strategy: salted fingerprint sessions, no identity, or opt-in identifiers.
- Search Console: still not set up, and still the primary SEO evidence.
- Umami stays until something else can answer the same questions; there is no
  sunset date.
