# Analytics

One analytics system runs on unrom.com: a self-hosted Umami instance. navprobe
is a separate project and is not deployed on unrom.

## Pipelines

- **Umami** — self-hosted at `stats.unrom.com`, loaded by its own client script.
  It derives an identity server-side from a salted `IP + UA` hash, sessionises
  on 30 minutes of inactivity, and powers the reports. This is the only
  analytics running on the site. The script tag pins a sha384 SRI and uses
  `crossorigin="anonymous"`; update the hash in `web/app/root.tsx` whenever the
  Umami `script.js` changes. The edge CSP allows `stats.unrom.com` for scripts
  and connections and frame-ancestors `none` for `unrom.com`.

If navprobe is ever deployed as a source, it is a **separate source**: its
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

## Retention

- Umami events: 12 months, enforced by the retention job.
- Access logs: up to 30 days.

## Open decisions

- Search Console: still not set up, and still the primary SEO evidence.
- Umami stays until something else can answer the same questions; there is no
  sunset date.
