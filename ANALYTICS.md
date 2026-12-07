# Analytics

Two independent measurements run on unrom.com. They share no code, no
identifiers and no data path; the reader-facing text is on the legal page.

## Pipelines

- **Umami** — self-hosted at `stats.unrom.com`, loaded by its own client script.
  It derives an identity server-side from a salted `IP + UA` hash, sessionises
  on 30 minutes of inactivity, and powers the reports.
- **navprobe** — the first-party library in `navprobe/`, served as
  `/navprobe.js`. It reports one event per committed navigation and nothing
  else. The build unrom ships selects no identifiers, and the endpoint
  validates each event and discards it: there is no navprobe analytics yet.
  The library will move to its own repository; this file documents unrom's use.

Rules that keep them separate:

- Umami never receives navprobe events; navprobe never talks to Umami.
- `web/server.ts` contains no Umami code: the only mention is a comment stating
  that forwarding was removed.
- Both scripts are installed in `web/app/root.tsx` and run independently.

## Identity and consent

What the unrom deployment does:

- **No storage on the device.** The shipped navprobe build contains no
  `cookie`, `localStorage`, `sessionStorage` or `BroadcastChannel`; a browser
  test asserts this on the served bytes.
- **No client-side fingerprinting.** Identity, where it exists, comes from
  request metadata (IP, user agent) hashed on the server with a rotating salt.
  navprobe's fields describe the view; they are not fed into an identity hash.
- **Raw addresses are not stored.** Umami uses the IP to derive the country and
  the hash; the policy states the retention and the access-log exception.

That is why there is no consent banner: the ePrivacy rule is triggered by
storing or reading information on the reader's device, and nothing is stored
there. What remains is GDPR, not consent:

- a legitimate-interest assessment for analytics and access logs,
- accurate disclosure (the legal page) and a way to object,
- retention limits, with salt rotation as the identity-retention mechanism.

This is the mainstream reading, not a universal one: national authorities
differ, and any change to the list above needs a fresh look.

## Field selection is the consent lever

`web/package.json` (`build:navprobe`) defines what unrom collects:

```
path, query, title, referrer, screen, language, nav, elapsed
```

No identifiers. Changing that list is a product and legal change, not a build
tweak:

- adding `tab` or `visit` adds in-memory identifiers (no storage, but a visit
  identity), so the disclosure must say so;
- adding anything that stores on the device re-opens the consent question;
- adding high-entropy fields and feeding them into the server-side identity
  hash would turn measurement into fingerprinting.

The e2e spec fails if the served artifact ever contains a storage API again.

## Retention

- Umami events: 12 months, enforced by the retention job.
- Access logs: up to 30 days.
- navprobe events: not stored.
- Server-side identity hashes: bounded by the salt rotation period.

## Sunset rule for Umami

The overlap is a transition, not the architecture. Umami is retired when
navprobe's ingest can answer entry pages, page use and referral mix; then its
script and its paragraph on the legal page are removed in the same commit.
Keeping both indefinitely means duplicate beacons and two disagreeing views of
the same reader.

## Open decisions

- Identity strategy for the navprobe ingest: salted fingerprint sessions,
  no identity at all, or opt-in identifiers.
- Search Console: still not set up, and still the primary SEO evidence.
