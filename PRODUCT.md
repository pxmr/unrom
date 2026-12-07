# Product focus

unrom answers two questions, in this order.

## 1. What supports this device?

The visitor knows the device — their own, a family member's, or one they plan
to buy — and wants to see what it can run. They start from the phone, not from
a ROM.

- **Entry:** search by device name or codename.
- **Answer:** the device page, with its support options and sources.
- The option list is the evidence behind the answer, not the entry point.

## 2. What devices have the best support?

The visitor does not know the devices and is choosing one to buy or recommend.
They want a shortlist of devices and the ROMs that support them well.

- **Entry:** the support ranking (`/choose-device`).
- **Answer:** the best-supported device–ROM combinations — documented hardening,
  documented relocking and current builds, not a count of every port.
- "Best" means more documented support — current builds, active projects, and
  the properties a project documents (hardening, relocking). It never claims a
  device is safer, better quality or recommended. The ranking states its
  limits: no price, hardware or availability.

## What is secondary

Everything else is opportunistic: the full device directory, brands, custom
ROMs, the compatibility explorer, and the data/API. Keep them accessible and
indexable; do not let them displace the two jobs. A secondary surface may be
promoted or removed, but not on intuition. Usage analytics runs (see
[`ANALYTICS.md`](./ANALYTICS.md)), but there is no agreed rule for turning it
into promotion or demotion; until there is one, decisions follow the documented
focus and the observable data.

## Decision rules

- **Primary navigation** is the device search and the device ranking.
  Everything else lives under Browse or in the footer.
- **The device page is the canonical answer for job 1.** The compatibility
  explorer (`/rom-compatibility`) is a cross-device view, not the primary
  answer to either job.
- **Rankings describe documented support facts** — coverage, freshness, and the
  properties a project documents for itself. They never judge a project's
  quality or a device's safety; see the neutrality rule in
  [`AGENTS.md`](./AGENTS.md).
- **Deployed URLs stay.** Navigation and labels may change, but an existing
  URL is kept, or redirected deliberately for SEO. It is not removed as
  cleanup.
- **Evidence before promotion.** A new primary surface needs evidence, not a
  hunch. Analytics data is collected (see [`ANALYTICS.md`](./ANALYTICS.md)) but
  is not yet a promotion rule; Search Console is still not set up, so the
  documented focus and the observable data remain the evidence.

## Pair pages

A device–ROM pair is the atomic fact, but not every pair deserves its own
indexable page. The decision is a hybrid:

- **Anchors first.** Device and ROM rows get stable anchors
  (`/devices/<vendor>/<codename>#rom-<rom>` and
  `/roms/<rom>#device-<vendor>-<codename>`), so a specific option can be linked
  without creating a duplicate page.
- **Gated pair pages.** A pair page exists and is indexed only when it carries a
  checkable fact beyond the source link: a build date, documented relock or
  documented hardening. Its URL is
  `/devices/<vendor>/<codename>/<rom>`, and it is canonical for the combination.
  Reference-only pairs stay `noindex` and canonical to the device page; they
  remain reachable through the device page and their source link.
- **Evidence first.** Before a pair page is published, the hardening source and
  the project status are exposed on the pair surface. A “hardened” claim without
  the project’s own link does not meet the site’s standard.
- **Measure, then expand.** Expansion waits for usage evidence and an agreed
  rule for using it; until both exist, the gated set stands. Indexing all
  options at once is rejected as a doorway risk.

At the 2026-11-30 snapshot: 4,392 pairs, of which 1,964 have a date, relock or
hardening, and 2,428 have only a reference. Those numbers decide the initial
indexable set, not the ambition.

## Not now

Install instructions: unrom does not publish flashing steps. `/install` routes a
reader to the guide the ROM project publishes for the device, and a pair page
links that guide where the project has one. Play Integrity and banking status,
hardware or price advice are also out: the dataset does not support them, and
they are separate products.

Search Console is not set up, and there is no analytics-driven promotion or
demotion rule yet: data is collected, decisions still follow the documented
focus. See [`ANALYTICS.md`](./ANALYTICS.md).
