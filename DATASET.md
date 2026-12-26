# The dataset

One place for what the dataset covers, where each fact comes from, what is
missing and why, and what is being worked on. The authoritative lists stay in
code (`server/src/ingest/sources.ts` for fetchers,
`server/src/sources/registry.ts` for normalizers); upstream attribution stays in
`ATTRIBUTION.md`.

## Contents

- [Backlog](#backlog)
- [Coverage](#coverage)
- [Sources](#sources)
- [Triage](#triage)
- [Evidence](#evidence)

## Backlog

- [x] Record bootloader-unlock status per device. `DeviceDetail.bootloaderUnlock`
      (OpenAPI 1.14.0) carries a device-scoped statement with the source's own
      wording, source URL, optional external guide URL and read date, while the
      vendor-level policy stays separate. LineageOS wiki supplies 308 device
      statements: `is_unlockable: false` for 79 (`unsupported`),
      `custom_unlock_cmd` for 101 (`supported`, command quoted in the summary),
      `unlock_bootloader_guide` for 16 (`supported`, guide URL published) and
      `no_oem_unlock_switch: true` for 112 (`conditional`, device-specific method
      may exist). /e/OS device install guides add 283 statements (203
      `supported`, 80 `conditional` for ASUS's disabled unlock app, LG's ended
      official support, devices without an official method, Sony's service-menu
      check, and Motorola's waiting period or eligibility). After merging, the
      dataset holds 498 device statements; missing means no source states one,
      never that the bootloader is locked. Vendor policies cover eleven vendors
      (fairphone, google, htc, huawei, motorola, nothing, oneplus, oppo, realme,
      sony, xiaomi); Samsung and ASUS still publish no usable policy page.

- [x] Survey vendor-level bootloader-unlock policies for additional vendors.
      Added OPPO and realme as `conditional`/`some`: OPPO's official Deep
      Testing announcement covers selected mainland-China models with account,
      quota and approval conditions; realme's Community collection publishes
      model-specific Deep Testing tools and tutorials. Huawei is `unsupported`/
      `all`: Huawei Service states the unlock code application service ended on
      25 July 2018 and it no longer offers codes. Vivo, TECNO/Infinix, ZTE,
      Nokia and LG publish no usable official policy page and stay uncovered.

- [x] Find additional project sources for per-device bootloader-unlock
      statements. Surveyed on 2026-12-26 and added /e/OS install guides: each
      codename's guide carries device-scoped unlocking steps or warnings (283
      statements; 190 devices gained a statement beyond LineageOS). iodéOS
      publishes relock compatibility only, CalyxOS mentions Verizon Pixel
      unlocking prohibitions generically and recommends relocking, GrapheneOS
      documents OEM unlocking generically, and crDroid/BaikalOS `bootloader`
      fields are empty or point at boot images. Devices whose guide has no
      explicit unlocking section stay null.

Vendor support (2026-12-26): `DeviceDetail.vendorSupport` carries the vendor's
stated support end, matched from the committed `server/vendor-support.json`
(fetched from endoflife.date) to a device name. Only entries whose citation is
on the vendor's own domain are published; Pixel is absent because its entries
cite Wikipedia and Google's policy page states a policy duration rather than a
per-model end date. 843 devices have a date (Samsung 622, Nokia 105, Motorola
103, OnePlus 8, Fairphone 5). A missing date means untracked, not unsupported,
and region, carrier or model variant can change it.
`bash scripts/refresh-data.sh` fetches the snapshot, fails when it is older than
30 days, and exports the dates in `unrom.json`.

- [x] Emit a vendor-support match report. `npm run vendor:report` writes
      `server/dist/vendor-support-report.json`: 402 of 581 labels matched, 843
      devices dated; 59 entries have no vendor link and 120 labels do not match
      a catalogue name (mostly newer Motorola/Samsung models), with near misses
      and reasons recorded. Fourteen reviewed Samsung variant aliases and
      Nokia 9 → Nokia 9 Pureview were curated where the model is the same;
      device aliases match only when every matching name agrees on the date,
      and unsupported spelling differences stay unmatched.

- [x] Add the next Play catalogue brand tier. Mapped 52 brand strings (49 new
      vendors plus iQOO→vivo, Onn (Walmart)→walmart and General Mobile→gm),
      covering 2,087 previously excluded brand+codename groups. The existing
      name and form-factor gates kept 628 catalogue devices (557 phones, 25
      tablets, 46 TVs); the remaining rows stay excluded rather than guessed.

- [x] Continue the Play catalogue brand tier. Mapped 85 brand strings covering
      every excluded brand with at least 25 groups: 83 new vendors plus
      ACE France/Global→ace and SPC Mobile→spc. This covered 2,440 more
      brand+codename groups and added 831 catalogue devices (769 phones, 13
      tablets, 48 TVs, 1 handheld); the remaining tail is below 25 groups per
      brand. Existing gates and duplicate policy still apply, and the audit
      reports no issues.

- [x] Continue the Play catalogue tail (brands with 20-24 groups). Mapped 79
      brand strings covering 1,722 more groups: 77 new vendors plus MLS
      Innovation/Making Life Simple→mls and MyPhone (PL)→myphone. This added 699
      catalogue devices (627 phones, 24 tablets, 48 TVs); four cross-vendor
      near-collisions were reviewed and accepted in the duplicate policy. The
      remaining brand tail is below 20 groups per brand.

- [x] Continue the Play catalogue tail (brands with 15-19 groups). Mapped 119
      brand strings covering 2,322 more groups: 117 new vendors plus SPC
      Universe→spc and Logic→logicmobility. This added 1,001 catalogue devices
      (phones, tablets, TVs and 18 handhelds). Fourteen cross-vendor
      near-collisions were reviewed and accepted in the duplicate policy. The
      remaining brand tail is below 15 groups per brand.

- [x] Continue the Play catalogue tail (brands with 10-14 groups). Mapped 196
      brand strings covering 2,271 more groups: 192 new vendors plus Admiral
      Overseas Corporation→aoc, HYUNDAI_MAESTRO→hyundai, PCD LLC→pcd and
      KTCtv→ktc. This added 857 catalogue devices. Ten cross-vendor
      near-collisions were reviewed and accepted in the duplicate policy. The
      remaining brand tail is below 10 groups per brand.

- [x] Continue the Play catalogue tail (brands with 5-9 groups). Mapped 507
      brand strings covering 3,356 more groups: 497 new vendors plus eight
      aliases to existing vendors (MTN, Tecno Mobile, Kruger_Matz,
      Prestigio_Solutions, LG_Electronics, F150, Intermec and Xolo). This added
      1,409 catalogue devices. Twenty cross-vendor near-collisions were
      reviewed and accepted in the duplicate policy. The remaining brand tail
      is below 5 groups per brand.

- [x] Continue the Play catalogue tail (brands with 2-4 groups). Mapped 1,206
      brand strings (1,205 unique keys) covering 3,243 more groups: 1,196 new
      vendors plus eight aliases to existing vendors (X-mobile, denver,
      Uniqcell, ETEL_premium, i-PLUS, PointMobile, Tagtech and X_View). This
      added 1,395 catalogue devices. Twenty-five cross-vendor near-collisions
      were reviewed and accepted in the duplicate policy. The remaining
      unknown-brand tail is 1,495 mostly single-device groups.

- [x] Finish the Play catalogue brand map. Mapped the final 1,445 single-group
      brand strings (including Hoozo and Winnovo spelling fixes), covering
      1,494 more groups: 1,428 new vendors plus 13 aliases to existing vendors.
      This added 546 catalogue devices. Thirteen cross-vendor near-collisions
      were reviewed and accepted in the duplicate policy. Only the generic
      `Nobrand` row remains deliberately excluded as an unknown brand.

- [x] Record verified-boot support per device–ROM pair, with a source. The
      statement is curated per project in `server/src/data/verified-boot.ts`,
      like relock: it applies to every pair of the project, and a device rule
      can override it. Verified boot is a different question from whether the
      vendor allows unlocking or whether the ROM documents relocking.

Verified boot (2026-12-02): `RomSupport.verifiedBoot` carries the project's
statement and its source. It is a project-level fact applied to each pair, not a
verification by unrom: GrapheneOS documents verified boot with rollback
protection for firmware and the OS. Null means no statement covers the pair, not
that verified boot is absent. Its 19 pairs carry the project-wide statement; the
AXP.OS device pages add per-device statements below.

Relock and hardening (2026-12-25): AXP.OS publishes per-device `relockable_*` and
`verifiedboot_*` fields for its Pro and Slim flavors on each
`content/devices/<Brand>/<codename>.md` page. Those statements now cover its 24
mapped devices (13 relock supported / 11 unsupported; 17 VerifiedBoot v2.0
supported / 7 unsupported), and the project's feature table documents ASB
patches, hardened malloc, a hardened kernel and WebView, so AXP.OS joins
GrapheneOS in `HARDENED_ROMS`. Null still means no project statement covers the
pair, not that the capability is absent.

Build kind (2026-12-26): a pair carries the source's own official/unofficial
statement, and the device, compatibility and pair surfaces label an unofficial
build. It is never inferred from a roster or a filename: a source that publishes
no flag is `unknown`, not "official". AlphaDroid (36 official) and Lunaris AOSP
(1 official) state it from the explicit `buildtype` field; its other values
(`userdebug`, `gapps`, `vanilla`, flavours) stay unknown. CandyRoms, DerpFest,
BaikalOS and Project PixelAge state it from their flags too, iodéOS's
official supported-devices page separates officially supported models from the
community's unofficial list (61 official), /e/OS device pages label each
build version `(official)` or `(community)` (25 official; community is a
separate build type and stays unknown), and AxionOS OTA documents state
`romtype: OFFICIAL` (61 official). That is 337 official mappings and one
unofficial (`projectpixelage` on `xiaomi/lancelot`); the other 3,403 are
unknown. Maintenance/status fields, filenames and roster names are not official
flags. The official-builds group stays blocked because a 9.0% label would
describe a fraction of the catalogue as if it were the whole.

- [ ] Add the remaining device groups. Hardened, relock supported, recently
      updated and with ROMs have dedicated pages under `/device-groups`, and
      the menu links to them. Long support and legacy stay blocked by coverage —
      vendor-stated dates cover part of the catalogue; official builds by
      coverage — few mappings state a kind. Each group is a property of the
      device–ROM pair, so a pair may appear in several. The current numbers are
      in [`docs/coverage.md`](./docs/coverage.md), not here.
- [x] Record the Android version per device–ROM pair. Derived from OTA
      metadata's `os_sdk_level` for LineageOS, Lunaris AOSP and AlphaDroid, and
      for crDroid from its OTA JSON or the Android version named on its
      downloads index; published as `build.androidVersion` (`BuildInfo`,
      OpenAPI 1.11.0). On 2026-12-25 the survey added the explicit version
      fields in PixelExperience and AOSPExtended (newest supported version),
      PixelOS, SuperiorOS, PixelExtended, DerpFest (`latest.version`), iodéOS's
      device table, CandyROMs, WitAqua, 2by2 and WaveOS, AXP.OS's device
      frontmatter (`android_pro` / `android_slim`), CipherOS's embedded build
      data, and the anchored release filename patterns in Evolution X and
      Project PixelAge, taking coverage from 19.7% to 38.8% of mappings. /e/OS
      device pages add their `Build versions` label (`A16`, `A15`, ...), taking
      coverage to 46.4% (1,736 of 3,741 mappings). LineageOS for microG adds
      the newest build file's release branch (`18.1` through `24.0`) mapped to
      its Android version, and Project Infinity X's build branch (`17`/`16`)
      adds its Android version, taking coverage to 61.4% (2,296 of 3,741
      mappings). Sources whose `version` field is a ROM version (VoltageOS,
      AlphaDroid, Lunaris) or that list several supported Android versions per
      kernel (Kali NetHunter) stay unset. Counts are in
      [`docs/coverage.md`](./docs/coverage.md).

Build dates (2026-12-26): AxionOS OTA documents (`datetime`), Black Iron build
documents (`datetime`), SparkOS device pages (`Latest Release`), Clover device
pages (`Last build`) and Project Infinity X build documents (`timestamp`) add
per-device dates, taking coverage to 55.0% (2,057 of 3,741 mappings). The
remaining zero-date rosters publish no date in their source; Nameless AOSP/CLO
device folders expose dates only through SourceForge's rate-limited RSS.

Security patch (2026-12-26): only LineageOS (`os_patch_level`), crDroid
(`os_patch_level`), Lunaris AOSP (`os_patch_level`), GrapheneOS (release notes)
and AlphaDroid (`os_patch_level`) publish an explicit patch level; the other
sources' snapshots and upstream OTA/build documents do not state one. Coverage
stays 540 of 3,741 mappings (14.4%); a missing patch is not inferred from the
build date.

- [ ] Define "reach" and instrument it before changing the frontend. The only
      figure today is that under 0.1% of visits reach the data page, which
      measures one page rather than how the data is consumed. Record device→ROM
      outbound clicks, filter use, export downloads and search→page arrivals,
      then decide from those whether a page or the data page is under-discovered
      or correctly niche. Deferred: usage analytics is on hold until further
      notice (see `PRODUCT.md`).

Install router (2026-12-01): `/install` is the device-first router — search,
device page, ROM page, then the project's own guide. unrom publishes no steps. A
pair page links the per-device guide for LineageOS, CalyxOS and /e/OS, whose
guide addresses are stable and codename-based; a project without one gets no
link rather than a guessed address. GrapheneOS publishes one project-wide guide;
its pair page labels that link as a project guide. `bash scripts/refresh-data.sh`
probes one guide per project and fails on 404/410. The "router, never steps"
rule is in [`PRODUCT.md`](./PRODUCT.md).

- [ ] Reconsider the data page once reach is instrumented. It already carries
      JSON, SQLite and OpenAPI; whether it needs to become a clearer entry point
      or is correctly niche depends on the measurement above, not on taste.
      Deferred with reach instrumentation.
- [ ] Find the queries the site receives impressions for without a page that
      answers them. Export Search Console queries with impressions and no
      matching URL, group them by intent (a device model, a ROM, a task such as
      installing a custom ROM), and record each gap. A gap that needs data goes
      to the coverage list; one an existing page already answers becomes a
      title or copy fix, not a new page. Needs Search Console access; the export
      is small, the credentials are the blocker. Deferred: usage analytics is on
      hold until further notice (see `PRODUCT.md`).

Source freshness (2026-11-30): `RomDetail.sourceHealth` carries each source's
last success and last error, built from the committed `source-health.json`, and
the ROM page shows the newest successful fetch. It is a field on the ROM rather
than a separate resource because the freshness question and the ROM's claims are
read together; a separate join would make them easy to read apart. A successful
fetch means the roster was read, not that the project published a new build.

Site crawl (2026-11-30): a breadth-first crawl from `/` reached every
`/sitemap-pages.xml`, `/sitemap-devices.xml`, `/sitemap-brands.xml` and
`/sitemap-roms.xml` URL within three links. Device pages divide 850 at depth 2
and 98 at depth 3; brands and ROMs sit at depth 2. Pair pages sit one hop beyond
their device page, so the deepest are at depth 4 — the same long-tail exception
as the device page itself. No indexable page needs a search to reach.

### Parked

Revisit when the blocker changes, not before.

- [ ] Add ROM-vs-ROM comparison pages only where the data supports one.
      "GrapheneOS vs CalyxOS" is answered by shops, blogs and Reddit because no
      project page does. Generate a page only for pairs that share enough
      devices to state something checkable, so the result is not a thin doorway
      page. Blocker: no evidence of demand, and few pairs share enough devices
      for a checkable comparison.
- [ ] Date the frozen `/e/OS` rosters before their claims can count again.
      `eos-v1-s/a14/a15/a16/v1-t.yml` are committed branch snapshots that
      `ingest` no longer fetches, and they carry no date. They are provenance
      only: their parser publishes no records, so none of their claims reach the
      mapping table (including the former PL2, chef, deadpool, wade, DRG, evert
      and ocean mappings and the frozen-only `sapphire` row); the snapshots
      stay as raw provenance. `v1-t`/`a14` say which release built them, not
      when, and the Git commit dates record when this repository was seeded,
      not when the branch froze. Blocker: the source repository is no longer
      publicly readable, so there is no dated statement to cite.
- [ ] Record whether a ROM's builds are reproducible. A source host is recorded
      for 52 of the 274 ROMs (`rom-sources.ts`, shown as "Project source" on the
      ROM page); the rest are mostly projects whose roster is a website.
      Reproducibility is the other half of "can I check this": GrapheneOS
      publishes it, most projects do not, so add the flag when it can be stated
      per project rather than assumed. Blocker: it is a per-project fact with no
      shared source.
- [x] Record the last commit per project, completing the freshness picture.
      `roster:updates` reads each tracked GitHub roster repository's commit Atom
      feed (no API rate limit) and commits `server/roster-updates.json`; the
      build publishes `rosterUpdatedAt` and `rosterUrl` on `RomDetail` (OpenAPI
      1.12.0), separate from when unrom last fetched the source. Website-only
      rosters stay null rather than guessing.
- [ ] Publish a diff between builds: what changed since the last one. The
      content hash already changes; humans cannot see why. Needs build history,
      which the pipeline does not keep today. Blocker: that history.

Decided against, so it is not proposed again: a Play Integrity / banking status
page. The fact is not ours to verify, it decays within weeks, and a stale answer
is exactly the false claim the project refuses to publish.

## Coverage

Current coverage — totals and per-project device counts, current builds and last
fetch — is generated from the built dataset into
[`docs/coverage.md`](./docs/coverage.md) by `npm run coverage:report`.
`npm run check:coverage` fails when that file and the build disagree, and every
refresh regenerates it. The counts in the notes below describe a source's
roster when the integration was written, not today.

Index of Android ROM projects from the coverage references in
[ATTRIBUTION.md](./ATTRIBUTION.md).
🟢 = implemented · ❌ = evaluated, not implemented · unmarked = not yet evaluated.
Implemented ROMs use unrom's canonical names.

Out of scope: recoveries, root tools, GSIs and repacks, OEM stock skins.

- 🟢 2by2 Project
- Abhix MIUI
- AetheriaOS
- AetherOS
- 🟢 AfterlifeOS
- 🟢 AICP
- 🟢 AIM ROM
- Alch3myOS
- 🟢 AlphaDroid
- ❌ AlrightOS
- Altair ROM
- ❌ AmogOS Rom
- ❌ AmyROM
- ❌ Ancient OS
- Androidfuckery
- ❌ AOKP
- ❌ AOSDP
- 🟢 AOSiP
- 🟢 AOSP Extended
- ❌ Aquari OS
- AquariumUI
- ❌ ArfoxOS
- 🟢 ArrowOS
- ASCP
- ASCP OSS
- AstralOS Project
- ❌ Atomic OS
- ❌ AuroraDroid
- AviumUI
- 🟢 AwakenOS
- 🟢 AxionOS
- 🟢 AXP.OS
- AyakaUI
- 🟢 BaikalOS
- ❌ BananaDroid
- ❌ BeastROMs
- BenzeneOS
- ❌ Benzo ROM
- ❌ Bianca Project
- 🟢 Black Iron Project
- 🟢 BlissROMs
- ❌ BodyOS
- ❌ Bootleggers ROM
- ❌ BsdkOS
- CaesiumOS
- ❌ CAF Extended
- 🟢 CalyxOS
- 🟢 CandyRoms
- 🟢 Carbon ROM
- 🟢 CatalystOS
- ❌ Cesium OS
- chaoticOS
- CharaROM
- CharlieOS
- 🟢 CherishOS
- 🟢 CipherOS
- ❌ Citrus CAF
- 🟢 Clover
- ❌ ClownUI
- ❌ Colt OS
- ❌ ConquerOS
- CortenaOS
- 🟢 CorvusOS
- ❌ Cosmic OS
- 🟢 crDroid
- ❌ CyanogenMod
- ❌ Cygnus ROM
- ❌ Cypher OS
- DarwinAOSP
- 🟢 DerpFest
- ❌ Descendant X
- ❌ Dirty Unicorns
- ❌ DivestOS
- 🟢 dotOS
- 🟢 DroidX-UI
- 🟢 /e/OS
- Edith-AOSP
- ❌ EliteRoms
- ❌ ElytraOS
- ❌ Eternity OS
- 🟢 EtherealOS
- ❌ euclidOS
- ❌ EunoiaOS
- ❌ Evervolv
- 🟢 Evolution X
- ❌ ExTHmUI
- FeatherOS
- ❌ FeatherROM
- Ferrum OS
- ❌ FireHound
- ❌ Flamingo OS
- ❌ Floko ROM
- Fluent-AOSP
- ❌ Fluid OS
- ❌ Fork LineageOS
- ❌ fortuneOS
- 🟢 Freaky OS
- Frosty
- Fundamental OS
- ❌ Fusion OS
- 🟢 GenesisOS
- ❌ GhostOS
- Good4Nothing-AOSP
- 🟢 GrapheneOS
- Halcyon - Calla Lily
- ❌ Halcyon
- 🟢 Halogen OS
- HaloUI
- 🟢 Havoc-OS
- ❌ HentaiOS
- HertzifyOS
- ❌ HyconOS
- Hyper Mint
- HyperArt
- HyperIN
- HyperOS Reborn
- HyperVN
- HyperVoltron
- IchthysOS
- 🟢 iodéOS
- ❌ Ion OS
- ❌ IronOS Project
- ❌ Jaguar ROM
- 🟢 Kali NetHunter
- ❌ Kang OS
- 🟢 Kenvyra
- KleeUI
- ❌ Komodo OS
- ❌ Krypton Open Source Project
- ❌ LeafOS
- ❌ LeaOS
- ❌ LeaOS-OSS
- ❌ Legion OS
- ❌ LessAOSP
- ❌ LightningFastRom
- LightningOS AOSP
- 🟢 LineageOS
- 🟢 LineageOS for microG
- LineageOS x CLO
- LineageOS-Ext
- ❌ Liquid Remix
- ❌ LiquidSmooth
- ❌ LLuvia OS
- ❌ LMODroid
- LOS Modified
- LumineDroid
- 🟢 Lunaris AOSP
- ❌ LunarUI
- ❌ madOS
- ❌ Magnus OS
- ❌ Mallu OS
- 🟢 Project Matrixx
- ❌ MicaOS
- ❌ Miku UI
- ❌ MinusOS
- 🟢 MistOS
- MIUI ONE OS
- MIUI Pro
- MIUI TR
- ❌ MoKee ROM
- ❌ MSM Xtended
- 🟢 Nameless AOSP
- nasgoros
- ❌ NavaDroid
- Neoteric-OS
- NervAOSP
- ❌ Nitrogen OS
- Nucleus OS
- ❌ Nusantara Project
- ❌ Octavi OS
- ❌ Omni ROM
- ❌ OrionOS
- 🟢 PalladiumOS
- 🟢 Paranoid Android
- ❌ PenguinOS
- ❌ PhoenixAOSP
- ❌ Pixel Blaster OS
- ❌ Pixel Dust
- 🟢 Pixel Experience
- PixelBuilds
- 🟢 PixelExtended
- PixelLines
- 🟢 PixelOS
- PixelOS-CLO
- PixelOS-GM
- ❌ PixelPlusUI
- 🟢 PixelStar
- 🟢 PixysOS
- ❌ POSP
- ❌ Project-1CE
- ❌ Project 404
- ❌ Project Arcana
- 🟢 Project Blaze
- Project CiRCLE
- ❌ Project Elixir
- Project Flare
- 🟢 Project Infinity X
- ❌ Project Kaleidoscope
- ❌ Project Kasumi
- 🟢 Project Lighthouse
- ❌ ProjectLisa-AOSP
- ❌ Project Mushroom
- Project Nirwana
- 🟢 Project PixelAge
- ❌ Project Radiant
- 🟢 Project Sakura
- Project Shinkai
- ❌ Project Streak
- ❌ Project Titanium
- ❌ Project Zephyrus
- ❌ ProjectEverest
- ❌ Proton AOSP
- Pulse-OS
- Raven AOSP
- RealizeUI
- 🟢 ReloadedOS
- ❌ Replicant
- ❌ Resurrection Remix OS
- ❌ ResurrectionRemix-Revived
- ❌ Revenge OS
- ❌ RevOS
- ❌ RiceDroid
- 🟢 RisingOS
- ❌ RohieOS
- RuriseOS
- rwiceAOSP
- ❌ Scorpion ROM
- ❌ SerasaOS
- ❌ ShapeShift OS
- ❌ SigmaDroid
- ❌ SkyLineUI
- 🟢 SlimRoms
- 🟢 SomethingOS
- ❌ SoniUI
- ❌ SonyAOSP (SODP)
- 🟢 SparkOS
- ❌ Spice OS
- ❌ Stag OS
- ❌ StatiX OS
- SunOS Project
- 🟢 Superior OS
- ❌ Syberia OS
- ❌ TenXOS
- 🟢 Tequila OS
- The Diva Project
- 🟢 The Kraken Project
- ❌ The Parasite Project
- ❌ The Pixel Project
- ❌ The Styx Project
- ❌ The XPerience Project
- ❌ Tipsy OS
- ❌ Toxyc OS
- ❌ TugaPower
- ❌ UltimateOS
- UOTAN OS
- ❌ UrukDroid
- uwuAOSP
- ❌ Validus OS
- ❌ Viper OS
- ❌ VoidUI
- 🟢 Voltage OS
- ❌ Watchdogs ROM
- 🟢 WaveOS
- ❌ Weeb Projekt
- 🟢 WitAqua
- ❌ Xdroid CAF
- ❌ Xdroid OS
- ❌ Xen AOSP
- ❌ Xenon HD
- ❌ xiaomi.eu
- 🟢 YAAP AOSP
- YAAPex
- ❌ Yukina Supremacy
- 🟢 ZeusOS

## Sources

Provenance and collection status for every ROM we evaluated: where the data
comes from, how fresh it is, and what stopped a source from being implemented.

> Status here is a research snapshot. The **authoritative** list is
> `server/src/ingest/sources.ts` (fetchers) and `server/src/sources/registry.ts`
> (normalizers); upstream attribution lives in `ATTRIBUTION.md`.

### Inclusion Criteria

1. **Installable** - Can be flashed to replace stock ROM
2. **Has device data** - Some form of device list exists

Recoveries, root tools, GSIs/repacks, and OEM stock skins are out of scope: they
are not ROMs with their own device rosters.

### ROMs

#### Implemented

| ROM                  | Base | Project Status  | Data Source             | Notes                                                                                                                                                                                                                                  |
| -------------------- | ---- | --------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2by2 Project         | AOSP | ✅ Active       | ✅ GitHub               | Android 16 `devices.json` unioned with the legacy vendor roster; 5 devices                                                                                                                                                             |
| AICP                 | AOSP | ✅ Active       | ✅ GitHub               | Build targets file with device codenames; ~12 active devices on Android 16 (w16.0 branch)                                                                                                                                              |
| AfterlifeOS          | AOSP | ✅ Active       | ✅ GitHub               | Single devices.json file with 20+ devices on Android 16                                                                                                                                                                                |
| AlphaDroid           | AOSP | ✅ Active       | ⚠️ Website              | `data/devices.json` build index (75 devices) unioned with `devices.md`; 82 devices. Newer builds carry `timestamp` and `os_patch_level`                                                                                                |
| ArrowOS              | AOSP | ❌ Discontinued | ✅ GitHub               | Last GitHub push March 2024; device data and code both frozen                                                                                                                                                                          |
| AwakenOS             | AOSP | ✅ Active       | ✅ GitHub               | Single devices.json file with 15 devices across Xiaomi, Redmi, OnePlus, realme, Motorola                                                                                                                                               |
| AxionOS              | AOSP | ✅ Active       | ✅ GitHub               | `api/downloads.json` from `AxionAOSP/official_devices`; 64 active devices                                                                                                                                                              |
| AXP.OS               | AOSP | ✅ Active       | ✅ GitHub               | DivestOS successor; one `content/devices/<Brand>/<codename>.md` per supported device in the `AXP-OS/axpos-org` site mirror (24 devices), cited directly; the website itself stopped resolving on 2026-11-23 (nameservers unresponsive) |
| BaikalOS             | AOSP | ✅ Active       | ✅ GitHub API           | OTA JSON at the root of `BaikalOS/android_vendor_BaikalOTA` (branch 13.0); 3 devices with `timestamp`, `device` and `buildtype`                                                                                                        |
| Black Iron Project   | AOSP | ✅ Active       | ✅ GitHub               | One `builds/<codename>.json` per device on `z16`; 11 active devices. Two files are malformed JSON and parsed from their raw text                                                                                                       |
| BlissROMs            | AOSP | ✅ Active       | ✅ GitHub               |                                                                                                                                                                                                                                        |
| CatalystOS           | AOSP | ❌ Discontinued | ✅ GitHub               | `devices.json` on branch 13; 3 active devices                                                                                                                                                                                          |
| CherishOS            | AOSP | ✅ Active       | ✅ API                  | API endpoint with 16 devices, last updated Dec 2025; includes recent devices like Xiaomi 13, OnePlus 13                                                                                                                                |
| Clover               | AOSP | ✅ Active       | ✅ GitHub               | Single `data/devices.json` file with 20 devices across Poco, Motorola, Nothing, Realme, Redmi, Xiaomi; on Android 16                                                                                                                   |
| CorvusOS             | AOSP | ❌ Discontinued | ✅ GitHub               | Single devices.json file with 15+ devices; last builds Nov 2022 (vT5.1, Android 13); org last pushed July 2023                                                                                                                         |
| crDroid              | AOSP | ✅ Active       | ✅ GitHub API           | Unions every version branch of the official OTA repo (Android 10–16); 302 devices matching crdroid.net. OTA JSON carries `timestamp` and `os_patch_level`                                                                              |
| DerpFest             | AOSP | ✅ Active       | ✅ API                  | Device index `derpfest.org/devices-index.json` (134 devices) with display names + latest build; download hosts vary                                                                                                                    |
| DroidX-UI            | AOSP | ✅ Active       | ✅ GitHub               | Single devices.json file with 20+ devices across Xiaomi, Nothing, Google, Samsung; last updated July 2025                                                                                                                              |
| dotOS                | AOSP | ❌ Discontinued | ✅ GitHub               | Last commit Sept 2022, stuck on Android 12; manifest last pushed Jan 2023; no activity since                                                                                                                                           |
| /e/OS                | AOSP | ✅ Active       | ⚠️ Website + GitLab     | Official devices page is the live roster; frozen GitLab CI snapshots remain because that repo is no longer public                                                                                                                      |
| Evolution X          | AOSP | ✅ Active       | ✅ GitHub API           | Per-device JSON unioned across release branches (`cnb`/`bka`/`vic`/`udc`); 143 devices; site lists 3 more (`berlin`/`enchilada`/`fajita`) with no build JSON                                                                           |
| EtherealOS           | AOSP | ✅ Active       | ✅ GitHub               | A14 `devices.json` (an array); 2 devices. The A13 file is truncated upstream                                                                                                                                                           |
| GenesisOS            | AOSP | ✅ Active       | ✅ GitHub               | `devices/DeviceList.json`; 15 maintained devices after dropping `isMaintained: false`                                                                                                                                                  |
| Halogen OS           | AOSP | ✅ Active       | ⚠️ Website              | Server-rendered `halogenos.org/devices`; 2 current devices with newest build date per card                                                                                                                                             |
| HavocOS              | AOSP | ❌ Discontinued | ✅ GitHub               | Data from Sept 2023; org last pushed Nov 2023; HavocOS Revived exists but has no device tracking                                                                                                                                       |
| iodéOS               | AOSP | ✅ Active       | ⚠️ Website + GitLab API | Official supported-devices table unioned with the GitLab release tree; the tree alone only lists devices with a current build                                                                                                          |
| Kali NetHunter       | AOSP | ✅ Active       | ✅ GitLab               | Device kernels YAML with detailed device information and Android versions                                                                                                                                                              |
| Kenvyra              | AOSP | ❌ Discontinued | ✅ GitHub               | Device data in Markdown files with YAML frontmatter; 4 devices; org last pushed Feb 2024                                                                                                                                               |
| LineageOS            | AOSP | ✅ Active       | ✅ GitHub API           | Device list via GitHub API; newest build per codename from `download.lineageos.org/api/v2/devices/<codename>/builds`, including `os_patch_level`                                                                                       |
| LineageOS for microG | AOSP | ✅ Active       | ⚠️ Website              | Official build-host directory index (430 devices); LineageOS rebuild with microG instead of Google apps                                                                                                                                |
| Lunaris AOSP         | AOSP | ✅ Active       | ✅ GitHub               | Per-device OTA JSON in `builds/` (45 devices, Android 16.2); active, builds through Sept 2026; JSON carries `timestamp` and `os_patch_level`                                                                                           |
| Matrixx              | AOSP | ❌ Discontinued | ✅ GitHub               | Single devices.json file with 30+ devices; org archived Sep 7, 2026                                                                                                                                                                    |
| MistOS               | AOSP | ✅ Active       | ✅ GitHub               | Single buildDevices.json file with 25+ devices on Android 16                                                                                                                                                                           |
| Nameless AOSP        | AOSP | ❌ Discontinued | ⚠️ Website              | SourceForge file listings for Nameless-AOSP and Nameless-CLO; 34 build targets; rebranded as SunOS Project                                                                                                                             |
| PalladiumOS          | AOSP | ❌ Discontinued | ✅ GitHub               | `official_devices.json` on branch 12.1; 13 devices                                                                                                                                                                                     |
| Paranoid Android     | AOSP | ✅ Active       | ✅ GitHub               |                                                                                                                                                                                                                                        |
| PixelExtended        | AOSP | ✅ Active       | ✅ GitHub               | Per-device OTA JSON in `builds/` (20 devices); maintainer list updated weekly (Nov 2026); device builds still Android 13                                                                                                               |
| PixelExperience      | AOSP | ❌ Discontinued | ✅ GitHub               | Upstream shutdown April 2024; org last pushed Apr 2024; committed snapshot is the final state                                                                                                                                          |
| PixelOS              | AOSP | ✅ Active       | ✅ GitHub               | Android 17 branch (`seventeen`); one JSON per device under `API/devices/`; 82 devices, one listed with no build yet (`infiniti`)                                                                                                       |
| PixelStar            | AOSP | ❌ Discontinued | ✅ GitHub               | `devices.json` on branch 15; 15 active devices (branch 14 marks them inactive)                                                                                                                                                         |
| PixysOS              | AOSP | ✅ Active       | ✅ GitHub               | Updater pushed Nov 2026; `official_devices` still last updated Sept 2024, so the roster is stale                                                                                                                                       |
| Project Blaze        | AOSP | ❌ Discontinued | ✅ GitHub               | Brand groups in `devices.json` (branch 14); 58 codenames after splitting combined entries and deduplicating                                                                                                                            |
| Project Infinity X   | AOSP | ✅ Active       | ✅ GitHub API           | Device JSON files from the Android 16 and 17 branches, unioned; 101 records                                                                                                                                                            |
| Project Lighthouse   | AOSP | ❌ Discontinued | ✅ GitHub               | `official_devices.json` on branch sailboat; 25 devices                                                                                                                                                                                 |
| Project PixelAge     | AOSP | ✅ Active       | ✅ GitHub API           | Individual device JSON files via GitHub API; 15 devices on Android 15, A16 WIP                                                                                                                                                         |
| Project Sakura       | AOSP | ✅ Active       | ✅ GitHub               | OTA `devices.json` (Android 16); 2 active devices                                                                                                                                                                                      |
| RisingOS             | AOSP | ✅ Active       | ✅ GitHub               | Active upstream: RisingOS-Revived (95 repos, pushes Oct 2026); RisingTechOSS is an Android 14 backup mirror. Device list in official_devices devices.md                                                                                |
| SomethingOS          | AOSP | ❌ Discontinued | ✅ GitHub               | `website_devices/devices.json`; 4 devices                                                                                                                                                                                              |
| SparkOS              | AOSP | ✅ Active       | ✅ Website              | `spark-os.tech/download` embeds 20 active devices in `__NEXT_DATA__`; the GitHub roster stopped in 2022                                                                                                                                |
| Tequila OS           | AOSP | ❌ Discontinued | ✅ GitHub               | `devices.json`; only 1 device is not marked discontinued                                                                                                                                                                               |
| WitAqua              | AOSP | ✅ Active       | ✅ GitHub               | `data/devices.json`; 5 devices with download metadata                                                                                                                                                                                  |
| YAAP AOSP            | AOSP | ✅ Active       | ✅ GitHub               | `<codename>/<codename>.json` in `device-info`; 13 active devices                                                                                                                                                                       |
| The Kraken Project   | AOSP | ❌ Discontinued | ✅ GitHub               | `official_devices/devices.json`; 36 devices                                                                                                                                                                                            |

#### Not Implemented

| ROM                         | Base      | Project Status  | Data Source | Notes                                                                                                                                    |
| --------------------------- | --------- | --------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Afterlife Project           | AOSP      | ❌ Discontinued | ❌ No data  | AOSP Extended fork by AfterLifePrjktAOSP; platform repos frozen Jun 2023; SourceForge release folder only, no device list                |
| AIM ROM                     | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Official device XMLs archived Apr 2020 (~30 devices); core repos last active Nov 2022; site frozen at 2020                               |
| AlrightOS                   | AOSP      | ❌ Discontinued | ❌ No data  | LineageOS fork; alrightos.xyz domain parked; no machine-readable device list                                                             |
| AmogOS Rom                  | AOSP      | ⚠️ Unclear      | ❌ No data  | LMOdroid-based; repos last active Dec 2024; no official device list                                                                      |
| AmyROM                      | AOSP      | ⚠️ Unclear      | ❌ No data  | LineageOS fork; amyrom.ml no longer resolves; no device list                                                                             |
| AncientOS                   | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Single website_api.json file with 70+ devices; data from 2022, last repo update Sept 2023                                                |
| AOKP                        | AOSP      | ❌ Discontinued | ⚠️ Website  | Discontinued after Android 9 (2020); repos inactive since 2022; aokp.co TLS broken; no maintained device roster                          |
| AOSDP                       | AOSP      | ❌ Discontinued | ⚠️ Website  | AOSP-based dark-theme ROM; core GitHub repos last touched 2019, downloads site Aug 2024, no JSON device list.                            |
| AOSiP                       | AOSP      | ❌ Discontinued | ✅ API      | AOSP ROM; devices.json lists ~33 codenames, but code froze 2022 and aosip.dev last updated Jan 2023.                                     |
| AospExtended                | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Suspended indefinitely August 2022; individual device repositories, no centralized device list                                           |
| Aquari OS                   | AOSP      | ❌ Discontinued | ❌ No data  | GitHub org marked "PROJECT NO LONGER ACTIVE"; last builds ~2020 (Android 10); no device list                                             |
| ArfoxOS                     | AOSP      | ⚠️ Unclear      | ❌ No data  | New org (2025); LineageOS-based; OTA repo empty, no published device list                                                                |
| Atomic OS                   | AOSP      | ❌ Discontinued | ⚠️ GitHub   | XDA threads marked discontinued; last builds 2018 (Android 8.1); individual device repos                                                 |
| AuroraDroid                 | AOSP      | ⚠️ Unclear      | ❌ No data  | LineageOS-based v2, repos active Oct 2025; no published device list                                                                      |
| BananaDroid                 | AOSP      | ❌ Discontinued | ⚠️ GitHub   | bananadroid.com domain for sale; official_devices repo last updated Mar 2024                                                             |
| BeastROMs                   | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Last builds Aug 2019 (Android 9); per-device repos only, no centralized list                                                             |
| Benzo ROM                   | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Repos last updated May 2023; Pixel device trees only, no centralized device list                                                         |
| Bianca Project              | AOSP      | ❌ Discontinued | ❌ No data  | AOSP/Proton-derived; GitHub org dormant since Dec 2023, no device list or OTA metadata published.                                        |
| BodyOS                      | AOSP      | ⚠️ Unclear      | ❌ No data  | 33 repos; last push Dec 2025; manifest only, no device roster.                                                                           |
| Bootleggers ROM             | AOSP      | ❌ Discontinued | ✅ GitHub   | AOSP (android-13.0.0_r43); code frozen 2023, site Aug 2024; devices.json generated from `_devices` front matter.                         |
| BsdkOS                      | AOSP      | ❌ Discontinued | ❌ No data  | AOSP fork (Project-Fluid base); org dormant since Nov 2021, no device list or OTA data published.                                        |
| CAF Extended                | AOSP      | ❌ Discontinued | ❌ No data  | AOSP+Qualcomm CAF build; last commits Jan–Mar 2022, no machine-readable device list found.                                               |
| CalyxOS                     | AOSP      | ✅ Active       | ⚠️ Website  | Device list on website, includes latest Pixel 9 series and 2024 Motorola devices, requires web scraping                                  |
| CandyRoms                   | AOSP      | ❌ Discontinued | ❌ No data  | AOSP-based; vendor_candy last updated Jul 2024; candyroms.org is now a parked search domain, no device data.                             |
| Carbon ROM                  | AOSP      | ✅ Active       | ⚠️ Website  | AOSP-based; builds dated May 2026 on get.carbonrom.org, but device list is only per-device HTML pages.                                   |
| Cesium OS                   | AOSP      | ❌ Discontinued | ⚠️ Website  | AOSP-based; GitHub org dormant since Jan 2023, device list only on the static website, no JSON.                                          |
| CipherOS                    | AOSP      | ✅ Active       | ⚠️ Website  | AOSP-based, actively committing Dec 2025; current 20-device list only on cipheros.org.in, repo JSON is stale.                            |
| Citrus CAF                  | AOSP      | ❌ Discontinued | ❌ No data  | Org dormant; most repos last touched 2019, latest 2022; only manifest XML, no devices.json/OTA list.                                     |
| ClownUI                     | AOSP      | ⚠️ Unclear      | ❌ No data  | Org bio says "Based on AOSP, WIP"; last commits Dec 2024; no official-devices repo or list.                                              |
| ColtOS                      | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Rebranded as Colt-Enigma; device builds on Android 11 from 2021; individual device JSON files                                            |
| ConquerOS                   | AOSP      | ❌ Discontinued | ❌ No data  | Org archived Apr 2024, last commits Jan 2024; docs/devices/devices.md lists devices but not machine-readable.                            |
| Cosmic OS                   | AOSP      | ❌ Discontinued | ⚠️ Website  | GitHub last activity Apr 2023; site ©2018 Android 8.1; cosmic-os.github.io/devices.html HTML only.                                       |
| CyanogenMod                 | AOSP      | ❌ Discontinued | ⚠️ Website  | Officially shut down December 2016 (10 years ago); succeeded by LineageOS (already implemented)                                          |
| Cygnus ROM                  | AOSP      | ❌ Discontinued | ⚠️ Website  | Last commits May 2023 on caf-13; cygnusos.com/downloadpage.html lists ~10 devices as HTML only.                                          |
| Cypher OS                   | AOSP      | ❌ Discontinued | ❌ No data  | Last commits 2019–2022; cypheros.co; no machine-readable device list found.                                                              |
| Descendant X                | AOSP      | ❌ Discontinued | ❌ No data  | Generic Treble GSI (no per-device list); last commit Sep 25 2020; only manifest/bug_tracker.                                             |
| Dirty Unicorns              | AOSP      | ❌ Discontinued | ❌ No data  | Shut down Mar 2021; repos last touched 2022; dirtyunicorns.com now expired/parked.                                                       |
| DivestOS                    | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Mobile OS discontinued December 2024; device data in shell script arrays (~170 devices), complex parsing                                 |
| EliteRoms                   | MIUI      | ✅ Active       | ⚠️ Website  | v4.09 HyperOS 3.1 A16 releases Sep 2026; linked github.com/elite is unrelated; real site elitedevelopment.com.pk + Telegram.             |
| ElytraOS                    | AOSP      | ⚠️ Unclear      | ❌ No data  | Last commits Jun 2024; only individual device trees (e.g. device_xiaomi_vayu), no devices.json.                                          |
| Eternity OS                 | AOSP      | ⚠️ Unclear      | ❌ No data  | github.com/EternityOS-Plus-Tiramisu returns 404; no verifiable 2026 activity or device list.                                             |
| euclidOS                    | AOSP      | ✅ Active       | ✅ GitHub   | Old euclidTeam org archived Jan 2026, source moved to euclidOS-AOSP (commits to Jun 2026); devices.json maintained.                      |
| EunoiaOS                    | AOSP      | ✅ Active       | ❌ No data  | Repos updated Aug 2026; manifest forks LineageOS lineage-23.2; no public device list found.                                              |
| Evervolv                    | AOSP      | ⚠️ Unclear      | ⚠️ Website  | AOSP mirror repos updated Nov 2025 on v-15.2 (A15) branch, but device builds on site date to ~2021.                                      |
| ExTHmUI                     | AOSP      | ❌ Discontinued | ❌ No data  | Main manifest last updated Sep 2024; exthmui-next code stops Dec 2024; exthmui.cn deprecated; solo maintainer.                           |
| FeatherROM                  | AOSP      | ⚠️ Unclear      | ❌ No data  | 38 repos; last push Aug 2025; SourceForge has no device folders.                                                                         |
| FireHound                   | AOSP      | ❌ Discontinued | ⚠️ Website  | Last repos Nov 2021; Lineage-based (LineageParts/lineage-sdk); only a 2017 website, no device list.                                      |
| Flamingo OS                 | AOSP      | ❌ Discontinued | ❌ No data  | All repos last updated 25 Dec 2022; org states a CLO base; no device list published.                                                     |
| Floko ROM                   | AOSP      | ❌ Discontinued | ⚠️ Website  | Patch README builds from crDroid android 13.0; repo archived Apr 2025; site claims AOSP but base is crDroid.                             |
| Fluid OS                    | AOSP      | ❌ Discontinued | ❌ No data  | Manifest repo is literally marked DISCONTINUED; last commits Aug 2022; no device list.                                                   |
| Fork LineageOS              | AOSP      | ❌ Discontinued | ❌ No data  | Self-described LineageOS fork by HyperTeam; last code Jul 2024; no official_devices repo.                                                |
| fortuneOS                   | AOSP      | ❌ Discontinued | ❌ No data  | AOSP org last commit Dec 2024; successor FortuneOS-CAF (CLO) last active Apr 2025; no device JSON.                                       |
| Freaky OS                   | AOSP      | ❌ Discontinued | ❌ No data  | Manifest last commit Dec 2020 (Android R); site last touched Apr 2023; no device list.                                                   |
| Fusion OS                   | AOSP      | ❌ Discontinued | ⚠️ Website  | Source last updated Feb 2024; official_devices offers only a human-readable devices.md list.                                             |
| GhostOS                     | AOSP      | ❌ Discontinued | ❌ No data  | AOSP/PixelExperience fork; GitHub org tagged "(EOL)", repos last updated Jul 2022.                                                       |
| GrapheneOS                  | AOSP      | ✅ Active       | ⚠️ Website  | Official device list; newest build per codename from `releases.grapheneos.org`; patch level from the `grapheneos.org/releases` changelog |
| Halcyon                     | AOSP      | ✅ Active       | ⚠️ Website  | AOSP; commits Sep 2026, Android 16 Bloom (16.2 in dev); devices documented only on wiki.                                                 |
| HentaiOS                    | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | AOSP/helluvaOS; last A15 "Vallhound"; officialDevices TOML last commit Jun 2025.                                                         |
| HyconOS                     | AOSP      | ❌ Discontinued | ❌ No data  | AOSP via PixelExperience/RevengeOS; final release v4.5.1 Sep 2021; repos inactive.                                                       |
| Ion OS                      | AOSP      | ❌ Discontinued | ❌ No data  | AOSP/"Pixel Goodies"; org repos all last updated Sep 2, 2020, builds marked EOL 2020.                                                    |
| IronOS Project              | AOSP      | ❌ Discontinued | ❌ No data  | AOSP/ProtonAOSP (A12); manifest last updated Mar 2022, Iron 2.2 Feb 2022.                                                                |
| Jaguar ROM                  | AOSP      | ⚠️ Unclear      | ❌ No data  | XDA-only AOSP build for Xperia XA2 Ultra (2022); no roster.                                                                              |
| Kang OS                     | AOSP      | ❌ Discontinued | ❌ No data  | AOSP/AOKP; repos last updated Aug 2021, final v2.1 "Elixir" Jun 2021.                                                                    |
| Komodo OS                   | AOSP      | ⚠️ Unclear      | ✅ GitHub   | AOSP; v5.0 Varanus (A15) builds Apr–May 2025; last GitHub activity May 2025.                                                             |
| Krypton Open Source Project | AOSP      | ❌ Discontinued | ⚠️ GitHub   | AOSP; org tagged "[EOL]", moved to Flamingo-OS (CLO); repos last updated Jun 2023.                                                       |
| LeafOS                      | AOSP      | ⚠️ Unclear      | ❌ No data  | Repos last pushed Aug 2025; no published device list or downloads (in rework).                                                           |
| LeaOS                       | LineageOS | ✅ Active       | ⚠️ Website  | LineageOS fork for older Huawei/Honor devices; XDA and SourceForge builds.                                                               |
| LeaOS-OSS                   | LineageOS | ✅ Active       | ⚠️ Website  | Open-source LeaOS fork; SourceForge `altairfr-huawei/LeaOS-OSS` plus XDA threads.                                                        |
| LegionOS                    | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Official devices repo last updated Feb 2021 (5+ years old); new org created 2023                                                         |
| LessAOSP                    | AOSP      | ⚠️ Unclear      | ❌ No data  | AOSP; source last pushed Jul 2025, GSI builds Jun 2025; no 2026 activity found.                                                          |
| LMODroid                    | AOSP      | ✅ Active       | ⚠️ Website  | LibreMobileOS ROM brand; device list on website, recent builds (Dec 2025), no machine-readable data                                      |
| LightningFastRom            | AOSP      | ❌ Discontinued | ❌ No data  | LineageOS forks; XDA thread labeled DISCONTINUED; last GitHub activity Feb 2024.                                                         |
| Liquid Remix                | AOSP      | ❌ Discontinued | ⚠️ GitHub   | XDA announced "indefinite hiatus" 2019; org dormant since Jul 2020.                                                                      |
| LiquidSmooth                | AOSP      | ❌ Discontinued | ⚠️ Website  | Discontinued 2016; no machine-readable data, only old XDA forum posts                                                                    |
| LLuvia OS                   | AOSP      | ❌ Discontinued | ❌ No data  | XDA "Based On: AOSP+CAF"; last framework push May 2020, dead since.                                                                      |
| LunarUI                     | AOSP      | ⚠️ Unclear      | ❌ No data  | WIP LineageOS fork, only 3 repos; no activity since Sep 2024, never released.                                                            |
| madOS                       | AOSP      | ❌ Discontinued | ❌ No data  | MediaTek Android Developers; no published roster.                                                                                        |
| Magnus OS                   | AOSP      | ❌ Discontinued | ❌ No data  | Org marked "(EOL)"; README says use LineageOS trees; last activity Jul 2023.                                                             |
| Mallu OS                    | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Org titled "Discontinued", repos archived; Android 10 era, last activity ~2022.                                                          |
| MicaOS                      | AOSP      | ✅ Active       | ❌ No data  | 38 repos; last push Jun 2026; OTA repo covers only Nothing Phone (1), no device roster.                                                  |
| Miku UI                     | AOSP      | ✅ Active       | ⚠️ GitHub   | AOSP; active 2026 (Blooming B4 builds Mar 2026); repos updated Sep 2026.                                                                 |
| MinusOS                     | AOSP      | ✅ Active       | ❌ No data  | 59 repos; last push Jul 2026; manifest only, no device roster.                                                                           |
| MoKee ROM                   | AOSP      | ❌ Discontinued | ⚠️ Website  | Last nightlies Jan 6 2023; GitHub android repo dormant since Dec 2022; download site unreachable.                                        |
| MSM Xtended                 | AOSP      | ❌ Discontinued | ❌ No data  | Development halted Jan 2022; final XT v7.6 (A13) builds mid-2023.                                                                        |
| NavaDroid                   | AOSP      | ⚠️ Unclear      | ❌ No data  | Named in ROM index lists only; no GitHub org, website, or release feed found.                                                            |
| Nitrogen OS                 | AOSP      | ❌ Discontinued | ❌ No data  | Org archived Oct 25 2025; final Pixel 6a A14 work, last activity Jul 2025.                                                               |
| Nusantara Project           | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Site states development inactive; last device update May 2023, repos Dec 2023.                                                           |
| Octavi OS                   | AOSP      | ⚠️ Unclear      | ❌ No data  | Staging org shows WIP commits to Jul 2025; original Octavi-OS org idle since 2022; no device-list repo.                                  |
| OmniROM                     | AOSP      | ❌ Discontinued | ⚠️ Website  | Project officially closed in 2026 (started 2013); website shows "We are closed" announcement                                             |
| OrionOS                     | AOSP      | ❌ Discontinued | ⚠️ GitHub   | README states LineageOS/crDroid base; OTA repo last commit Apr 2025; site orionos.tech/device.                                           |
| The Parasite Project        | AOSP      | ✅ Active       | ⚠️ GitHub   | Active core/frameworks (pushes Jan 2026); device_manifests is a StatiXOS fork, no centralized device list                                |
| PenguinOS                   | AOSP      | ✅ Active       | ✅ GitHub   | `Project-PenguinOS/OTA` publishes machine-readable device data; org pushed Nov 2026; implementable                                       |
| PhoenixAOSP                 | AOSP      | ❌ Discontinued | ❌ No data  | "Phoenix Android 13 ROM"; all repos incl. vendor last updated Dec 2023.                                                                  |
| Pixel Blaster OS            | AOSP      | ❌ Discontinued | ⚠️ Website  | Org says AOSP-based; repos last active Mar 2024; no devices.json found.                                                                  |
| Pixel Dust                  | AOSP      | ❌ Discontinued | ❌ No data  | PixelDust Project X; last device commit Aug 2024, core source idle since ~2021.                                                          |
| PixelPlusUI                 | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Last commit Feb 2023 (3+ years ago), stuck on Android 13; requires fetching 48 individual device JSON files                              |
| The Pixel Project           | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Org archived Mar 5 2026; official_devices has devices.json; last commit Nov 2025.                                                        |
| POSP                        | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | 181+ individual device repositories; last builds 2021-2022 (Android 11/13 era), no centralized device list                               |
| Project-1CE                 | AOSP      | ⚠️ Unclear      | ❌ No data  | 119 repos; last push Nov 2025; per-device repos, no central roster.                                                                      |
| Project 404                 | AOSP      | ✅ Active       | ⚠️ Website  | Manifest and vendor repos updated May 24 2026; AOSP experiments; no JSON list.                                                           |
| Project Arcana              | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Org marked [EOL]; last commits 2022; site lists ~24 devices; AEX-derived.                                                                |
| Project Elixir              | AOSP      | ✅ Active       | ⚠️ Website  | Device list on website with wide manufacturer support; on Android 16, no machine-readable data source                                    |
| ProjectEverest              | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Manifest tracks lineage-21.0; last commits Oct–Nov 2024; per-device JSON files (e.g. X00TD.json).                                        |
| Project Kaleidoscope        | AOSP      | ❌ Discontinued | ⚠️ Website  | Main org repos last updated Oct 14 2024; device trees in Kscope-Devices; no devices.json.                                                |
| Project Kasumi              | AOSP      | ❌ Discontinued | ⚠️ GitHub   | GitHub org archived Apr 2024; last commits Mar 2024; README states LineageOS-based Materium.                                             |
| ProjectLisa-AOSP            | AOSP      | ⚠️ Unclear      | ❌ No data  | 46 repos; last push Dec 2025; manifest only, no device roster.                                                                           |
| Project Mushroom            | AOSP      | ❌ Discontinued | ❌ No data  | Org marked "Deprecated", moved to Miku-UI; last manifest commit Apr 2025; no device list repo.                                           |
| Project Radiant             | AOSP      | ❌ Discontinued | ✅ GitHub   | Last org activity Mar 2024 (web repo); XDA A12 threads tag AOSP; device list is markdown only.                                           |
| Project Streak              | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Last commits Jun 2022; org description redirects to @tequilaOS; only one device OTA file exists.                                         |
| Project Titanium            | AOSP      | ❌ Discontinued | ❌ No data  | Last commits Apr 2020; org description says AOSP-based; no device list repo, website only.                                               |
| Project Zephyrus            | AOSP      | ❌ Discontinued | ❌ No data  | Org archived Feb 2025; last commits Sep 2024; XDA calls it "ProtonKnockOff", mostly Proton-based.                                        |
| Proton AOSP                 | AOSP      | ❌ Discontinued | ⚠️ Website  | Site banner "no longer maintained"; last commit Dec 2022; page lists 6 Pixel codenames, no JSON.                                         |
| ReloadedOS                  | AOSP      | ⚠️ Unclear      | ✅ GitHub   | Site says CAF-based; last commits Jun 2024; device.json in Reloaded-Devices/official_devices.                                            |
| Replicant                   | AOSP      | ⚠️ Unclear      | ⚠️ Website  | Only 8 maintained devices (2010-2013 era Galaxy devices), no machine-readable data source                                                |
| Resurrection Remix OS       | AOSP      | ❌ Discontinued | ✅ API      | Main org last commit Feb 2023; site still advertises RR 8.6 (Android 10); revival fork archived 2025.                                    |
| ResurrectionRemix-Revived   | AOSP      | ❌ Discontinued | ❌ No data  | GitHub org archived 2025-01-04; last commits Aug 2024; resurrectionremix.com stale (Android 10, spam blog).                              |
| Revenge OS                  | AOSP      | ❌ Discontinued | ⚠️ GitHub   | SourceForge last release 2021-10; GitHub commits to Dec 2022; ships per-device maintainers.json.                                         |
| RevOS                       | MIUI      | ❌ Discontinued | ⚠️ Website  | SourceForge RevOS-MIUI last updated 2019-12-23; MIUI custom ROM for Xiaomi; no device JSON.                                              |
| RiceDroid                   | AOSP      | ❌ Discontinued | ❌ No data  | RiceDroid-devices holds device trees only (last push Jan 2023); no OTA repo, device index, or release feed.                              |
| RohieOS                     | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Last manifest commit Jun 2023; official_devices lists only jasmine_sprout (branch 11).                                                   |
| Scorpion ROM                | AOSP      | ❌ Discontinued | ❌ No data  | Last repo activity Feb 2022; scorpionrom.com now offline; manifest credits AOSP, Dirty Unicorns, ABC.                                    |
| SerasaOS                    | AOSP      | ⚠️ Unclear      | ❌ No data  | 87 AOSP repos, last commit Nov 2024; no releases, device list, or public site found.                                                     |
| ShapeShift OS               | AOSP      | ❌ Discontinued | ❌ No data  | Last activity Apr 2024 (Android 13 manifest); shapeshiftos.com JS-only; trees at ShapeShiftOS-Devices.                                   |
| SigmaDroid                  | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Manifest credits crDroid/LineageOS; per-codename OTA JSON; latest commits May–Jul 2025.                                                  |
| SkylineUI                   | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Organization archived Feb 2025; only 2 devices, stuck on Android 13, last builds 2023-2024                                               |
| SlimRoms                    | AOSP      | ❌ Discontinued | ✅ GitHub   | Last release Slim7 2.0 in 2018; site data/devices.json is machine-readable; GitHub to Nov 2021.                                          |
| SoniUI                      | AOSP      | ❌ Discontinued | ❌ No data  | XOSP-Reborn inactive since May 2021; README says org abandoned at Android 12; no device list.                                            |
| SonyAOSP (SODP)             | AOSP      | ⚠️ Unclear      | ❌ No data  | Sony Open Devices AOSP builds; XDA threads, no central roster.                                                                           |
| Spice OS                    | AOSP      | ❌ Discontinued | ⚠️ GitHub   | AOSP, "Under Rebase"; last commits Mar 2023.                                                                                             |
| Stag OS                     | AOSP      | ❌ Discontinued | ⚠️ GitHub   | AOSP 14 (android-14.0.0_r54); last commits Sep 2024; no machine-readable list.                                                           |
| StatiX OS                   | AOSP      | ✅ Active       | ⚠️ GitHub   | Frameworks updated Aug 2026; per-device manifest XML, builds listed 13–16.                                                               |
| SuperiorOS                  | AOSP      | ⚠️ Unclear      | ⚠️ GitHub   | Core repos last updated Jan 2025; requires fetching 70+ individual device JSON files from two repos                                      |
| Syberia OS                  | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Last official build Mar 2024 (v7.1/Android 14); per-device OTA JSON.                                                                     |
| TenXOS                      | AOSP      | ❌ Discontinued | ❌ No data  | LineageOS 21 base; last commits Dec 2024; device list is markdown.                                                                       |
| The Styx Project            | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Pure AOSP (android-15.0.0_r9); repo commits Dec 2024, device org last 2022.                                                              |
| The XPerience Project       | AOSP      | ✅ Active       | ⚠️ GitHub   | CLO/CAF; commits up to Sep 2026; wiki-generated device YAML.                                                                             |
| Tipsy OS                    | AOSP      | ❌ Discontinued | ❌ No data  | SlimRoms-derived (forks); last commits Nov 2020; no device list.                                                                         |
| Toxyc OS                    | AOSP      | ❌ Discontinued | ❌ No data  | AOSP; last commits Nov 2020; no device list or JSON.                                                                                     |
| TugaPower                   | LineageOS | ⚠️ Unclear      | ❌ No data  | LineageOS-based builds; no central roster.                                                                                               |
| UltimateOS                  | AOSP      | ❌ Discontinued | ❌ No data  | AOSP; last commits Sep 2024; official-devices link broken.                                                                               |
| UrukDroid                   | AOSP      | ❌ Discontinued | ❌ No data  | Archos Gen8 Android 2.2 firmware; archived project.                                                                                      |
| Validus OS                  | AOSP      | ❌ Discontinued | ❌ No data  | Dead GZOSP-based ROM; org repos last updated Aug 2020, Android 10 era.                                                                   |
| Viper OS                    | AOSP      | ❌ Discontinued | ⚠️ GitHub   | Discontinued Pie ROM; SourceForge last update 2019-10-27, site still online.                                                             |
| VoidUI                      | AOSP      | ❌ Discontinued | ❌ No data  | Archived Apr 2024; last source push Mar 2024 (Android 14), development abandoned.                                                        |
| VoltageOS                   | AOSP      | ✅ Active       | ⚠️ GitHub   | Text file with codenames only, no device names; requires codename-to-name mapping                                                        |
| Watchdogs ROM               | AOSP      | ⚠️ Unclear      | ❌ No data  | XDA/SourceForge builds for OnePlus devices; no central roster.                                                                           |
| WaveOS                      | AOSP      | ❌ Discontinued | ❌ No data  | EOL after last build Oct 2021; repos last touched Oct 2022, maintainership closed.                                                       |
| Weeb Projekt                | AOSP      | ❌ Discontinued | ❌ No data  | Beta AOSP fork; last commit Aug 2022, SourceForge build Dec 2020.                                                                        |
| Xdroid CAF                  | AOSP      | ❌ Discontinued | ❌ No data  | Superseded CAF variant of xdroidOSS; org's last commit Aug 2023 before move to xdroid-oss.                                               |
| Xdroid OS                   | AOSP      | ✅ Active       | ✅ GitHub   | Reborn Apr 2026 under Nauzyx Labs; org now branded "z0", AOSP repos pushed Jul 2026.                                                     |
| Xen AOSP                    | AOSP      | ⚠️ Unclear      | ❌ No data  | No official GitHub/site or device list found; only the unrelated Linaro xen-aosp hypervisor project                                      |
| Xenon HD                    | AOSP      | ❌ Discontinued | ⚠️ Website  | Dead AOSP/Lineage ROM; last commits Nov 2022, official site stuck on 2018 Pie.                                                           |
| xiaomi.eu                   | MIUI      | ✅ Active       | ⚠️ Website  | Device list in forum thread; community-modified MIUI ROM with multilingual support, requires web scraping                                |
| Yukina Supremacy            | AOSP      | ⚠️ Unclear      | ❌ No data  | Named in ROM index lists only; no upstream repos, website, or release feed found.                                                        |
| ZeusOS                      | AOSP      | ❌ Discontinued | ❌ No data  | Dead Android 11 Lineage-based ROM; core repos last updated 2021 (manifest 2023).                                                         |

### Per-device references

Every edge should cite the **best human-verifiable source** for the claim that
the ROM supports that device. In order of preference:

1. the ROM's own per-device page,
2. a device-specific thread (e.g. an XDA thread),
3. a pinned deep link to the exact file/commit the record came from.

Provenance (the URL a fetcher happened to read) is a tiebreaker, not the
headline: a raw URL is used only when it is itself a good citation.

- **A: URL already in the raw data.** The fetcher receives a device-specific
  URL and it is a citation. A URL is _not_ a citation when it is a contact link
  (Telegram, Discord), a download artifact or store page (`.zip`, pling), a
  maintainer profile, or shared across devices; such a source falls through to
  B, then C, then D. A pure contact field (e.g. `supportgroupurl`) is never
  picked.
- **B: deterministic device page.** A per-device page exists and is derivable
  from the codename. Because the URL is built rather than observed, it is
  recorded as `derived` and must resolve before it is published.
- **C: list-only.** No per-device page; cite a pinned deep link to the exact
  file/commit the record came from.
- **D: no device-specific page.** Cite the source index if one exists and
  record it here as an exception.

At the 2026-11-30 build, 1,904 of 4,597 mappings carry an observed citation and
2,693 a derived one. The derived set is almost entirely sources that publish no
per-device URL in the data they serve: the LineageOS wiki YAML (649), LineageOS
for microG (446), the frozen `/e/OS` CI snapshots (599) and DerpFest's index
(135). `/e/OS`'s live roster now names each device page, so its 287 current
mappings are observed.

Class B is checked by `npm run check:references --workspace server` (part of
`bash scripts/refresh-data.sh`, which commits the result). It probes every
`derived` URL; **404/410 means dead** and the build drops the citation, because
an unverifiable citation is worse than none. 403/429/5xx/timeouts are unknown
and never demote. Results are committed
in `server/reference-overrides.json`; the build consumes them offline. A URL the
source published (`observed`) is evidence on its own and is not re-probed
per URL. The separate observed-citation check keeps a small verification ledger
in `server/observed-health.json`: due citations are probed oldest-first up to a
per-run budget, with explicit `ok`, `dead`, `blocked` and `unreachable` states.
A host that blocks automated checks or keeps timing out gets a cooldown instead
of having every citation on it probed in one run; blocked and unreachable
citations are retried later and are never treated as dead. A confirmed dead
observed citation fails the refresh and is dropped from the built dataset (the
raw snapshot is kept).

A domain that stops resolving never answers 404, so its citations would stay
forever with every probe reading as unknown. That case is curated, not
automated: a transient resolver failure looks the same as a dead domain, and
one automated verdict would drop every citation on the host at once. Add the
host to `server/reference-blocklist.json` with the date and the DNS evidence.
The build drops derived citations on that host and its subdomains exactly as it
drops a dead URL. The file is edited by hand, so a refresh never rewrites it;
delete the entry when the domain resolves again and the citations return.

The `/e/OS` live roster can mark a still-listed device with a
"legacy — unsupported" note. That is recorded as a device–ROM lifecycle
statement, in the source's own words and with the roster as its citation; the
pair stays in mappings and on device pages, but it does not count as current
support. A row without the note carries no lifecycle claim, and frozen `/e/OS`
snapshots are not annotated by inference.

Lifecycle coverage (2026-12-25): explicit per-device status fields now supply
lifecycle statements for AfterlifeOS, AwakenOS, AxionOS, CatalystOS, Clover,
DroidX-UI, Evolution X, GenesisOS, Lunaris AOSP, MistOS, Project Matrixx,
PalladiumOS, Paranoid Android, PixelExperience, PixelExtended, PixelOS,
PixelStar, PixysOS, Project Sakura, SparkOS, Tequila OS, The Kraken Project,
WitAqua and YAAP AOSP. 910 mappings carry a lifecycle statement (599 supported,
311 unsupported), up from 36 `/e/OS`-only unsupported entries.
PixelExperience's per-version `deprecated` flags state whether any listed
version remains current; MistOS `enabled`, GenesisOS `isMaintained` and SparkOS
`active` supply the other status labels.
Tequila OS's `discontinued: true` entries stay as mappings with an unsupported
lifecycle rather than being dropped; AxionOS keeps its active-only roster.
Build flavours, maintainer names and missing fields are not lifecycle
statements.

These rules are enforced globally by the adapter gate (`isCitation` in
`server/src/sources/adapter.ts`): a raw reference is kept only when it passes
the gate _and_ is unique to one device.

| Source               | Class | Reference                                                                 |
| -------------------- | ----- | ------------------------------------------------------------------------- |
| LineageOS            | B     | `wiki.lineageos.org/devices/<codename>/`                                  |
| LineageOS for microG | B     | `download.lineage.microg.org/<codename>/`                                 |
| AlphaDroid           | B     | `alphadroid.org/#devices?codename=<codename>`                             |
| AXP.OS               | C     | `AXP-OS/axpos-org` `content/devices/<Brand>/<codename>.md`                |
| AxionOS              | B     | `axionos.org/download/<codename>`                                         |
| Nameless AOSP        | C     | SourceForge `files/<codename>/` (AOSP and CLO projects)                   |
| Paranoid Android     | A/C   | `xda_thread`, else pinned `AOSPA/ota` devices file                        |
| PixysOS              | A/B   | `supported_bases[].xda_thread`, else `pixysos.com/<codename>`             |
| Evolution X          | B     | `evolution-x.org/device/<codename>`; `stone` → XDA thread                 |
| BlissROMs            | A/B   | unique `support_thread` (XDA), else `blissroms.org/downloads/<codename>`  |
| Project Infinity X   | B     | `projectinfinity-x.com/downloads/<codename>`                              |
| CherishOS            | B     | `cherishos.com/devices/<codename>`                                        |
| CorvusOS             | C     | pinned `CorvusRom-Devices/jenkins` devices.json (download host dead)      |
| crDroid              | B     | `crdroid.net/<codename>/<major>` (site index), else pinned OTA JSON       |
| DerpFest             | B     | SourceForge `files/<codename>/`, else pinned `devices-index.json`         |
| CandyRoms            | B     | SourceForge `files/…/<codename>/`, else pinned `devices.json`             |
| Lunaris AOSP         | C     | pinned OTA `builds/<codename>.json` (unique thread when present)          |
| PixelExtended        | A/C   | unique `forum_url`/`xda_thread`, else pinned OTA `builds/<codename>.json` |
| Project PixelAge     | C     | SourceForge `files/<codename>/`                                           |
| RisingOS             | C     | pinned `RisingOS-Revived/official_devices` devices.md                     |
| PixelExperience      | B     | `download.pixelexperience.org/<codename>`                                 |
| PixelOS              | B     | `pixelos.net/download/<codename>`                                         |
| Clover               | B     | `thecloverproject.com/download/<codename>`                                |
| dotOS                | B     | `www.droidontime.com/devices/<codename>`                                  |
| /e/OS                | A/B   | live roster's device link, else `doc.e.foundation/devices/<codename>`     |
| Kenvyra              | B     | `kenvyra.xyz/devices/<codename>/`                                         |
| AICP                 | C     | pinned `vendor_jenkins/aicp-build-targets`                                |
| ArrowOS              | C     | pinned `arrow_infrastructure_devices/arrow.devices`                       |
| Havoc-OS             | C     | pinned `Havoc-OS/Devices` devices file                                    |
| iodéOS               | C     | `iode.tech/iodeos-official-supported-devices` (index)                     |
| Kali NetHunter       | C     | pinned `kali-nethunter-kernels` devices.yml                               |
| AwakenOS             | B     | `awakenos.vercel.app/downloads/<codename>`                                |
| DroidX-UI            | C     | pinned `DroidX-UI-Devices/vendor_droidxOTA` devices.json                  |
| Matrixx              | C     | pinned `Matrixx-Devices/official_devices` devices.json                    |
| AfterlifeOS          | C     | pinned `AfterlifeOS/device_afterlife_ota` devices.json                    |
| MistOS               | C     | pinned `MistOS-Devices/official_devices` buildDevices.json                |
| BaikalOS             | C     | pinned `BaikalOS/android_vendor_BaikalOTA` `<codename>.json` (13.0)       |
| Black Iron Project   | C     | per-device `OTA/builds/<codename>.json` (z16)                             |
| Halogen OS           | A     | `halogenos.org/devices/<codename>` (link published by the devices page)   |
| SparkOS              | C     | pinned `spark-os.tech/download` (`__NEXT_DATA__`)                         |
| YAAP AOSP            | C     | per-device `device-info/<codename>/<codename>.json`                       |
| CatalystOS           | C     | pinned `catalyst-android/OTA` devices.json (branch 13)                    |
| PalladiumOS          | C     | pinned `Palladium-OS/official_devices` official_devices.json (12.1)       |
| PixelStar            | C     | pinned `Project-PixelStar/official_devices` devices.json (branch 15)      |
| Project Blaze        | C     | pinned `ProjectBlaze/official_devices` devices.json (branch 14)           |
| Project Lighthouse   | C     | pinned `lighthouse-os/official_devices` official_devices.json             |
| SomethingOS          | C     | pinned `SomethingOS/website_devices` devices.json                         |
| Tequila OS           | C     | pinned `tequilaOS/tequila_ota` devices.json                               |
| The Kraken Project   | C     | pinned `AOSPK/official_devices` devices.json                              |
| 2by2 Project         | C     | pinned `android_vendor_2by2-ota` and `vendor_2by2-ota` devices.json       |
| EtherealOS           | C     | pinned `Ethereal-Devices` A14 devices.json                                |
| GenesisOS            | C     | pinned `Website-Data` devices/DeviceList.json                             |
| Project Sakura       | C     | pinned `ProjectSakura/OTA` devices.json                                   |
| WitAqua              | C     | pinned `WitAquaOTA` data/devices.json                                     |

### Legend

**Base:**

- AOSP: Built from Android Open Source Project
- MIUI: Based on Xiaomi's proprietary MIUI
- Other: Other proprietary Android skins

**Data Source:**

- ✅ GitHub/GitHub API/GitLab/GitLab API: Direct file access, easy to implement
- ✅ API: Structured API endpoint, easy to implement
- ⚠️ GitHub/GitLab: Multiple files or complex structure, more prone to breaking changes
- ⚠️ Website: Web scraping, unreliable and could change with UI updates
- ❌ No data: No available device list

**Project Status:**

- ✅ Active: Project is actively maintained
- ⚠️ Unclear: Project status is unclear or inconsistent
- ❌ Discontinued: Project has been officially shut down
- ❓ Unknown: Project status not investigated

## Triage

Which of the ROMs with no device data have a public, machine-readable roster.
Produced on 2026-11-10 from the catalogue in `server/src/data/roms.ts` and the
source links in [ATTRIBUTION.md](./ATTRIBUTION.md).

### Method

1. Take the catalogue ROMs whose `rom_devices` rows are empty (237 of 277).
2. Resolve each one to its GitHub org or website from the two lists (150 of 237
   resolved; 87 have no public link).
3. List each org's repositories and look for roster-shaped JSON/YAML/XML under
   names such as `ota`, `official_devices`, `devices`, `website`, `*.github.io`.
4. Fetch and parse each candidate: count codenames and take the last commit
   date for that file.

Counts are codenames in the file at scan time, not a guarantee that every entry
maps to a device in the registry. Old files are kept in the list with their
date so the staleness is visible.

### Current coverage

- 277 catalogue ROMs; 40 have device data, 237 do not.
- Of the 237: 31 active, 103 unknown, 103 discontinued; 168 are already marked
  ❌ in the coverage list and 69 are unevaluated.
- The 31 active ROMs were all previously marked ❌, so this is largely a
  re-check of stale evaluations, not first-time discovery.

Progress: Tier 1, three of the four Tier 2 ROMs and all of Tier 3 are
implemented, taking the catalogue from 40 to 66 ROMs with device data. Project
404 was skipped; see Tier 2.

### Tier 1: active, one clean JSON file

Best first batch: one fetcher and one normalizer each, stable URLs, current
branches.

| ROM           | Devices | File updated | Source                                                                                                                                                                              |
| ------------- | ------: | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2by2 Project  |       5 | 2026-06-16   | [`devices.json`](https://github.com/2by2-Project/android_vendor_2by2-ota/blob/main/devices.json) + [legacy](https://github.com/2by2-Project/vendor_2by2-ota/blob/main/devices.json) |
| ProjectSakura |       2 | 2026-09-30   | [`OTA/devices.json`](https://github.com/ProjectSakura/OTA/blob/16/devices.json)                                                                                                     |
| WitAqua       |       5 | 2025-03-07   | [`data/devices.json`](https://github.com/WitAqua/WitAquaOTA/blob/main/data/devices.json)                                                                                            |
| GenesisOS     |      16 | 2024-09-14   | [`devices/DeviceList.json`](https://github.com/GenesisOS/Website-Data/blob/v2/devices/DeviceList.json)                                                                              |
| EtherealOS    |       2 | 2026-01-01   | [`devices.json`](https://github.com/Ethereal-OS/Ethereal-Devices/blob/A14/devices.json)                                                                                             |

2by2 publishes one roster per Android branch, so the current `android_vendor_*`
file and the legacy `vendor_*` file are unioned. EtherealOS's A13 file is
truncated upstream; the A14 branch is a clean array and is the one to use.

### Tier 2: active, a directory of per-device JSON

The codenames are file or directory names, so the roster comes from a GitHub
tree listing. One shared fetcher (tree API, one request per repo) can serve
these, but the tree API is rate-limited to 60 requests an hour unauthenticated;
keep it to one call per repo per refresh.

| ROM                | Devices | Status      | Source                                                                       |
| ------------------ | ------: | ----------- | ---------------------------------------------------------------------------- |
| Project 404        |      19 | Skipped     | `P-404/android_packages_services_ota/devices/*.json` — roster frozen in 2023 |
| SparkOS            |      20 | Implemented | `spark-os.tech/download` `__NEXT_DATA__` (GitHub roster stopped in 2022)     |
| YAAP               |      13 | Implemented | `yaap/device-info/*/*.json` (its site also proxies this through a worker)    |
| Black Iron Project |      11 | Implemented | `Black-Iron-Project/OTA/builds/*.json`                                       |

Project 404 is skipped rather than added: its org is active, but the only
machine-readable roster is the 2023 OTA repository and the current site is
behind a login. Publishing that list would claim support that has not been
built since 2023.

### Tier 3: discontinued, one clean JSON file

Single-file rosters from dormant projects. They still make the ROM page
indexable and add internal links, but the data is historical; prefer the newer
files and treat 2017–2020 snapshots as last-known support.

| ROM                | Devices | File updated | Status      | Source                                                        |
| ------------------ | ------: | ------------ | ----------- | ------------------------------------------------------------- |
| AOSiP              |      34 | 2021-07-21   | Implemented | `AOSiP/api/devices.json`                                      |
| Project Blaze      |      60 | 2024-12-03   | Implemented | `ProjectBlaze/official_devices/devices.json` (branch 14)      |
| SlimRoms           |      54 | 2017-11-05   | Implemented | `slimroms/slimroms.github.io/data/devices.json`               |
| The Kraken Project |      36 | 2022-02-07   | Implemented | `AOSPK/official_devices/devices.json`                         |
| TequilaOS          |       1 | 2024-03-22   | Implemented | `tequilaOS/tequila_ota/devices.json` (34 marked discontinued) |
| Project Lighthouse |      25 | 2022-04-15   | Implemented | `lighthouse-os/official_devices/official_devices.json`        |
| FreakyOS           |      20 | 2020-10-29   | Implemented | `FreakyOS/ota_config/devices.json`                            |
| PalladiumOS        |      13 | 2022-03-31   | Implemented | `Palladium-OS/official_devices/devices/official_devices.json` |
| PixelStar          |      15 | 2024-12-03   | Implemented | `Project-PixelStar/official_devices/devices.json` (branch 15) |
| ReloadedOS         |      12 | 2021-10-01   | Implemented | `ReloadedOS/official_devices/device.json`                     |
| ZeusOS             |       4 | 2021-07-06   | Implemented | `Zeus-OS/website_data/devices.json`                           |
| WaveOS             |       6 | 2021-06-16   | Implemented | `Wave-Project/website-api/devices.json`                       |
| SomethingOS        |       4 | 2024-07-13   | Implemented | `SomethingOS/website_devices/devices.json`                    |
| CatalystOS         |       3 | 2022-11-01   | Implemented | `catalyst-android/OTA/devices.json`                           |
| AIM ROM            |       2 | 2020-04-09   | Implemented | `AIMROM/aimrom.github.io/json/devices.json`                   |

Project Blaze groups its roster by brand, but three Xiaomi devices sit under the
"Nothing" group; the parser corrects them and splits the two entries that pack
several codenames into one string. PixelStar branch 15 is the live roster
(branch 14 marks every device inactive). The 2021-and-older rosters list the
manufacturer in their brand field, so the build resolves the curated vendor
when the model name matches (LG's Nexus 5 is google/hammerhead, not lg/).

### Tier 4: active, roster only in HTML or a site API

No static file: the site renders the list itself or asks an endpoint. These
need a parser per site (or a network trace to find the endpoint) and are more
fragile than the tiers above.

- CarbonROM — implemented from the build index at `get.carbonrom.org`, which
  lists every published build and links a page per device.
- CipherOS — implemented from the schema.org `ItemList` the devices page
  publishes for crawlers.
- VoltageOS — implemented from `VoltageOS/android_vendor_voltageota`, one build
  document per device at the repository root (the 2026-11 scan missed it).
- halogenOS — implemented from the server-rendered `halogenos.org/devices`
  cards; two Nothing devices with newest build dates.
- LMODroid, StatiXOS — sites still did not resolve during the 2026-12-25
  triage; their GitHub organisations have no roster repository.
- Project Elixir — `ProjectElixir-Devices/official_devices` has branches
  A12–A17. A17 lists 68 devices but with placeholder timestamps
  (`1700000000`) and empty URLs, while A16's real builds end in 2024; wait for
  real A17 builds instead of publishing placeholder dates.
- Halcyon, Miku-UI, The XPerience Project, Xdroid, EuclidOS — org exists but
  no roster-shaped file was found; their sites are JS apps.
- EunoiaOS — `eunoia_OTA` holds only `X00TD/changes.txt`; no roster.

### Not rosters (avoid)

These parse as device-shaped XML/JSON but are Android build metadata, not
supported-device lists: `EunoiaOS/*/devices.xml` (AOSP emulator config),
`FlokoROM`/`LiquidRemix`/`ResurrectionRemix` `packages_apps_*OTA` `ota.xml`
(app resources), and the per-device `ota.json` files under
`AOSP-Krypton/ota` and `Project-Zephyrus/OTA` (one build each; only useful if
the directory listing is enumerated).

### Tier 5: no public link

87 of the 237 have no GitHub or website in either list. All but seven are
`unknown` or `discontinued`, so they are likely dormant or Telegram-only.
The active ones worth a manual look: LeaOS, LeaOS-OSS, MicaOS, MinusOS,
PenguinOS, The Parasite Project, xiaomi.eu.

### Suggested order

1. Tier 1 (5 ROMs, 30 devices) — done.
2. Tier 2 (3 ROMs, 44 devices) — done; Project 404 skipped as stale.
3. Tier 3 (all 15 ROMs) — done. The 2021-and-older rosters are in as
   last-known support; each project is marked discontinued in the catalogue,
   so the pages state that the list is historical.
4. Tier 4 — CarbonROM, CipherOS and VoltageOS are in (80 mappings). Add the
   rest only where a stable endpoint exists; do not scrape a JS-only site.
5. Leave Tier 5 alone unless a link turns up from another source.

The coverage list still marks several of these ❌. Update it as each ROM is
implemented.

## Evidence

Real requests and observed use that justify a data or access decision. The work
lives in the backlog above; this section keeps the reason, so a later change can be judged
against what someone actually needed rather than against a hunch.

An entry earns its place when it shows intended use, not curiosity: a specific
question the product failed to answer, asked by someone who would act on the
answer. One person is a signal; two independent people asking the same thing is
a pattern. Record the observation and the link, not just the conclusion, and say
what the evidence does not prove.

### Template

```
#### YYYY-MM-DD: short title
- Source: link, and how it surfaced (search, referrer spike, issue, ...)
- Asked for: the question in the asker's terms
- Answered: what the product already covers
- Not answered: the part that stopped short
- Implication: the smallest change that would have answered it
- Limits: who this is, and what it does not establish
- Status: the open item in the backlog above
```

### Entries

#### 2026-11-12: Bootloader unlockability

- **Source**: [@Sans_Google on X](https://x.com/Sans_Google/status/2120618505523306874),
  surfaced by a Twitter referrer spike in Umami (`t.co` and
  `com.twitter.android`).
- **Asked for**: a directory of phones whose bootloader can be unlocked,
  from someone who now buys only unlockable devices and recommends them to
  clients.
- **Answered**: the devices themselves — vendor, model and codename search over
  9,104 devices, with the ROMs available per device.
- **Not answered**: whether a given device's bootloader can be unlocked. The
  reply recommending the site says so outright, for both directories it lists.
- **Implication**: an unlock-status field would make the directory the answer to
  the question that prompted the recommendation, instead of a lookup that stops
  one step short. The referral also landed on the root, so nothing on the entry
  page told the visitor whether the site answers this at all.
- **Limits**: one recommendation, one asker, an audience already fluent in
  custom ROMs. It establishes the question, not the demand volume or which
  vendors matter most.
- **Status**: open item in the backlog above (record bootloader-unlock status per
  device).

#### 2026-11-14: Bootloader unlockability, second source

- **Source**: [@sysodmins post 30428](https://t.me/sysodmins/30428), surfaced by
  a referrer spike in Umami and located by searching public Telegram channel
  histories for `unrom.com`. The first request to unrom.com arrived 14 seconds
  after the post; the channel had 41,022 subscribers and the post ~3.97K views
  at the time of review.
- **Asked for**: which devices can run custom ROMs, and which can be bought
  without risking a locked bootloader. The post recommends unrom.com as an index
  of more than 9,000 models and 277 ROMs, then links a bootloader-unlock
  repository for buyers.
- **Answered**: device, vendor and codename search over 9,104 devices, with the
  ROMs available per device.
- **Not answered**: whether a given device's bootloader can be unlocked.
- **Implication**: record bootloader-unlock status per device. This is the second
  independent recommendation in three days to point at the same gap.
- **Limits**: one large Russian-language channel, not a measured demand study. It
  establishes that the gap is visible to an audience already choosing hardware
  for custom-ROM support, not how many buyers would use the field or which
  vendors matter most.
- **Status**: open item in the backlog above (record bootloader-unlock status per
  device).
