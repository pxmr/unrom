# Coverage

Generated from the built dataset by `npm run coverage:report`; do not edit
by hand. `npm run check:coverage` fails when this file and the build
disagree, and every refresh regenerates it. The method, the sources and the
per-project notes live in [`../DATASET.md`](../DATASET.md).

A count of zero means the dataset holds no statement from a project, not that
the property is absent: see the neutrality rule in
[`../AGENTS.md`](../AGENTS.md).

## Totals

| Fact                                                     | Count  |
| -------------------------------------------------------- | ------ |
| Devices                                                  | 17,643 |
| ROM projects                                             | 274    |
| Device–ROM mappings                                      | 3,703  |
| Mappings with a build date                               | 1,832  |
| Mappings with an Android version                         | 729    |
| Mappings documenting relock supported                    | 91     |
| Mappings documenting relock unsupported                  | 306    |
| Mappings with a verified-boot statement                  | 19     |
| Mappings with evidence (a date, relock or verified boot) | 2,180  |
| Mappings whose source states official or unofficial      | 154    |
| Mappings the source marks legacy/unsupported             | 36     |

## Per ROM

`Devices` counts the pairs the source currently lists as supported;
`Legacy` counts pairs the source lists but marks legacy/unsupported, which
still appear in mappings and device pages. `With a build` is how many of the
ROM's current devices report a build date, out of `Devices`. `Last fetch` is
when the pipeline last read the source behind the ROM, not when its newest
build shipped.

| ROM                         | Status       | Devices | Legacy | With a build | Newest build | Last fetch |
| --------------------------- | ------------ | ------- | ------ | ------------ | ------------ | ---------- |
| LineageOS for microG        | active       | 484     | 0      | 484          | 2026-12-25   | 2026-12-25 |
| LineageOS                   | active       | 393     | 0      | 393          | 2026-12-25   | 2026-12-25 |
| crDroid                     | active       | 337     | 0      | 337          | 2026-12-25   | 2026-12-25 |
| /e/OS                       | active       | 264     | 36     | 0            | none         | 2026-12-25 |
| PixelExperience             | discontinued | 164     | 0      | 0            | none         | 2026-12-25 |
| Evolution X                 | active       | 163     | 0      | 163          | 2026-12-24   | 2026-12-25 |
| DerpFest                    | active       | 151     | 0      | 151          | 2026-12-24   | 2026-12-25 |
| Kali NetHunter              | active       | 143     | 0      | 0            | none         | 2026-12-25 |
| Project Infinity X          | active       | 115     | 0      | 0            | none         | 2026-12-25 |
| PixelOS                     | active       | 98      | 0      | 98           | 2026-12-25   | 2026-12-25 |
| AlphaDroid                  | active       | 92      | 0      | 90           | 2026-11-16   | 2026-12-25 |
| dotOS                       | discontinued | 84      | 0      | 0            | none         | 2026-12-25 |
| Project Matrixx             | discontinued | 83      | 0      | 0            | none         | 2026-12-25 |
| Project Blaze               | discontinued | 74      | 0      | 0            | none         | 2026-12-25 |
| RisingOS                    | active       | 72      | 0      | 0            | none         | 2026-12-25 |
| AxionOS                     | active       | 69      | 0      | 0            | none         | 2026-12-25 |
| Paranoid Android            | active       | 65      | 0      | 0            | none         | 2026-12-25 |
| CorvusOS                    | discontinued | 63      | 0      | 0            | none         | 2026-12-25 |
| iodéOS                      | active       | 62      | 0      | 0            | none         | 2026-12-25 |
| AfterlifeOS                 | active       | 61      | 0      | 0            | none         | 2026-12-25 |
| BlissROMs                   | active       | 61      | 0      | 0            | none         | 2026-12-25 |
| Carbon ROM                  | active       | 55      | 0      | 55           | 2026-10-29   | 2026-12-25 |
| Lunaris AOSP                | active       | 54      | 0      | 54           | 2026-12-22   | 2026-12-25 |
| SlimRoms                    | discontinued | 54      | 0      | 0            | none         | 2026-12-25 |
| DroidX-UI                   | active       | 51      | 0      | 0            | none         | 2026-12-25 |
| The Kraken Project          | discontinued | 45      | 0      | 0            | none         | 2026-12-25 |
| AOSiP                       | discontinued | 41      | 0      | 0            | none         | 2026-12-25 |
| Nameless AOSP               | discontinued | 41      | 0      | 0            | none         | 2026-12-25 |
| AospExtended                | discontinued | 37      | 0      | 0            | none         | 2026-12-25 |
| SuperiorOS                  | unknown      | 37      | 0      | 37           | 2024-12-26   | 2026-12-25 |
| PixysOS                     | active       | 36      | 0      | 0            | none         | 2026-12-25 |
| Project Lighthouse          | discontinued | 34      | 0      | 0            | none         | 2026-12-25 |
| MistOS                      | active       | 32      | 0      | 0            | none         | 2026-12-25 |
| CalyxOS                     | active       | 30      | 0      | 30           | 2026-12-08   | 2026-12-25 |
| Clover                      | active       | 28      | 0      | 0            | none         | 2026-12-25 |
| SparkOS                     | active       | 28      | 0      | 0            | none         | 2026-12-25 |
| AXP.OS                      | active       | 26      | 0      | 0            | none         | 2026-12-25 |
| Freaky OS                   | discontinued | 25      | 0      | 0            | none         | 2026-12-25 |
| ArrowOS                     | discontinued | 24      | 0      | 0            | none         | 2026-12-25 |
| AwakenOS                    | active       | 24      | 0      | 0            | none         | 2026-12-25 |
| GenesisOS                   | active       | 24      | 0      | 0            | none         | 2026-12-25 |
| PixelExtended               | active       | 24      | 0      | 24           | 2023-10-05   | 2026-12-25 |
| CherishOS                   | active       | 23      | 0      | 0            | none         | 2026-12-25 |
| Havoc-OS                    | discontinued | 23      | 0      | 0            | none         | 2026-12-25 |
| PixelStar                   | discontinued | 22      | 0      | 0            | none         | 2026-12-25 |
| CipherOS                    | active       | 21      | 0      | 0            | none         | 2026-12-25 |
| PalladiumOS                 | discontinued | 20      | 0      | 0            | none         | 2026-12-25 |
| Project PixelAge            | active       | 20      | 0      | 20           | 2025-06-10   | 2026-12-25 |
| GrapheneOS                  | active       | 19      | 0      | 19           | 2026-12-16   | 2026-12-25 |
| VoltageOS                   | active       | 17      | 0      | 17           | 2026-12-23   | 2026-12-25 |
| YAAP AOSP                   | active       | 15      | 0      | 0            | none         | 2026-12-25 |
| Black Iron Project          | active       | 14      | 0      | 0            | none         | 2026-12-25 |
| ReloadedOS                  | unknown      | 13      | 0      | 0            | none         | 2026-12-25 |
| AICP                        | active       | 10      | 0      | 0            | none         | 2026-12-25 |
| CandyRoms                   | discontinued | 7       | 0      | 7            | 2021-08-29   | 2026-12-25 |
| 2by2 Project                | active       | 6       | 0      | 0            | none         | 2026-12-25 |
| Kenvyra                     | discontinued | 6       | 0      | 0            | none         | 2026-12-25 |
| SomethingOS                 | discontinued | 6       | 0      | 0            | none         | 2026-12-25 |
| WaveOS                      | discontinued | 6       | 0      | 0            | none         | 2026-12-25 |
| ZeusOS                      | discontinued | 6       | 0      | 0            | none         | 2026-12-25 |
| CatalystOS                  | discontinued | 5       | 0      | 0            | none         | 2026-12-25 |
| Tequila OS                  | discontinued | 5       | 0      | 0            | none         | 2026-12-25 |
| WitAqua                     | active       | 5       | 0      | 5            | 2025-02-27   | 2026-12-25 |
| BaikalOS                    | active       | 4       | 0      | 4            | 2025-11-07   | 2026-12-25 |
| EtherealOS                  | active       | 3       | 0      | 0            | none         | 2026-12-25 |
| Project Sakura              | active       | 3       | 0      | 0            | none         | 2026-12-25 |
| AIM ROM                     | discontinued | 2       | 0      | 0            | none         | 2026-12-25 |
| Halogen OS                  | active       | 2       | 0      | 2            | 2026-12-21   | 2026-12-25 |
| Abhix MIUI                  | unknown      | 0       | 0      | 0            | none         | never      |
| AetheriaOS                  | unknown      | 0       | 0      | 0            | none         | never      |
| AetherOS                    | unknown      | 0       | 0      | 0            | none         | never      |
| Alch3myOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| AlrightOS                   | discontinued | 0       | 0      | 0            | none         | never      |
| Altair ROM                  | unknown      | 0       | 0      | 0            | none         | never      |
| AmogOS Rom                  | unknown      | 0       | 0      | 0            | none         | never      |
| AmyROM                      | unknown      | 0       | 0      | 0            | none         | never      |
| AncientOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| Androidfuckery              | unknown      | 0       | 0      | 0            | none         | never      |
| AOKP                        | discontinued | 0       | 0      | 0            | none         | never      |
| AOSDP                       | discontinued | 0       | 0      | 0            | none         | never      |
| Aquari OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| AquariumUI                  | unknown      | 0       | 0      | 0            | none         | never      |
| ArfoxOS                     | unknown      | 0       | 0      | 0            | none         | never      |
| ASCP                        | unknown      | 0       | 0      | 0            | none         | never      |
| ASCP OSS                    | unknown      | 0       | 0      | 0            | none         | never      |
| AstralOS Project            | unknown      | 0       | 0      | 0            | none         | never      |
| Atomic OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| AuroraDroid                 | unknown      | 0       | 0      | 0            | none         | never      |
| AviumUI                     | unknown      | 0       | 0      | 0            | none         | never      |
| AyakaUI                     | unknown      | 0       | 0      | 0            | none         | never      |
| BananaDroid                 | discontinued | 0       | 0      | 0            | none         | never      |
| BeastROMs                   | discontinued | 0       | 0      | 0            | none         | never      |
| BenzeneOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| Benzo ROM                   | unknown      | 0       | 0      | 0            | none         | never      |
| Bianca Project              | discontinued | 0       | 0      | 0            | none         | never      |
| BodyOS                      | unknown      | 0       | 0      | 0            | none         | never      |
| Bootleggers ROM             | discontinued | 0       | 0      | 0            | none         | never      |
| BsdkOS                      | discontinued | 0       | 0      | 0            | none         | never      |
| CaesiumOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| CAF Extended                | discontinued | 0       | 0      | 0            | none         | never      |
| Cesium OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| chaoticOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| CharaROM                    | unknown      | 0       | 0      | 0            | none         | never      |
| CharlieOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| Citrus CAF                  | discontinued | 0       | 0      | 0            | none         | never      |
| ClownUI                     | unknown      | 0       | 0      | 0            | none         | never      |
| ColtOS                      | unknown      | 0       | 0      | 0            | none         | never      |
| ConquerOS                   | discontinued | 0       | 0      | 0            | none         | never      |
| CortenaOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| Cosmic OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| CyanogenMod                 | discontinued | 0       | 0      | 0            | none         | never      |
| Cygnus ROM                  | discontinued | 0       | 0      | 0            | none         | never      |
| Cypher OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| DarwinAOSP                  | unknown      | 0       | 0      | 0            | none         | never      |
| Descendant X                | discontinued | 0       | 0      | 0            | none         | never      |
| Dirty Unicorns              | discontinued | 0       | 0      | 0            | none         | never      |
| DivestOS                    | discontinued | 0       | 0      | 0            | none         | never      |
| Edith-AOSP                  | unknown      | 0       | 0      | 0            | none         | never      |
| EliteRoms                   | active       | 0       | 0      | 0            | none         | never      |
| ElytraOS                    | unknown      | 0       | 0      | 0            | none         | never      |
| Eternity OS                 | unknown      | 0       | 0      | 0            | none         | never      |
| euclidOS                    | active       | 0       | 0      | 0            | none         | never      |
| EunoiaOS                    | active       | 0       | 0      | 0            | none         | never      |
| Evervolv                    | unknown      | 0       | 0      | 0            | none         | never      |
| ExTHmUI                     | discontinued | 0       | 0      | 0            | none         | never      |
| FeatherOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| FeatherROM                  | unknown      | 0       | 0      | 0            | none         | never      |
| Ferrum OS                   | unknown      | 0       | 0      | 0            | none         | never      |
| FireHound                   | discontinued | 0       | 0      | 0            | none         | never      |
| Flamingo OS                 | discontinued | 0       | 0      | 0            | none         | never      |
| Floko ROM                   | discontinued | 0       | 0      | 0            | none         | never      |
| Fluent-AOSP                 | unknown      | 0       | 0      | 0            | none         | never      |
| Fluid OS                    | discontinued | 0       | 0      | 0            | none         | never      |
| Fork LineageOS              | discontinued | 0       | 0      | 0            | none         | never      |
| fortuneOS                   | discontinued | 0       | 0      | 0            | none         | never      |
| Frosty                      | unknown      | 0       | 0      | 0            | none         | never      |
| Fundamental OS              | unknown      | 0       | 0      | 0            | none         | never      |
| Fusion OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| GhostOS                     | discontinued | 0       | 0      | 0            | none         | never      |
| Good4Nothing-AOSP           | unknown      | 0       | 0      | 0            | none         | never      |
| Halcyon                     | active       | 0       | 0      | 0            | none         | never      |
| Halcyon - Calla Lily        | unknown      | 0       | 0      | 0            | none         | never      |
| HaloUI                      | unknown      | 0       | 0      | 0            | none         | never      |
| HentaiOS                    | unknown      | 0       | 0      | 0            | none         | never      |
| HertzifyOS                  | unknown      | 0       | 0      | 0            | none         | never      |
| HyconOS                     | discontinued | 0       | 0      | 0            | none         | never      |
| Hyper Mint                  | unknown      | 0       | 0      | 0            | none         | never      |
| HyperArt                    | unknown      | 0       | 0      | 0            | none         | never      |
| HyperIN                     | unknown      | 0       | 0      | 0            | none         | never      |
| HyperOS Reborn              | unknown      | 0       | 0      | 0            | none         | never      |
| HyperVN                     | discontinued | 0       | 0      | 0            | none         | never      |
| HyperVoltron                | unknown      | 0       | 0      | 0            | none         | never      |
| IchthysOS                   | unknown      | 0       | 0      | 0            | none         | never      |
| Ion OS                      | discontinued | 0       | 0      | 0            | none         | never      |
| IronOS Project              | discontinued | 0       | 0      | 0            | none         | never      |
| Jaguar ROM                  | unknown      | 0       | 0      | 0            | none         | never      |
| Kang OS                     | discontinued | 0       | 0      | 0            | none         | never      |
| KleeUI                      | unknown      | 0       | 0      | 0            | none         | never      |
| Komodo OS                   | unknown      | 0       | 0      | 0            | none         | never      |
| Krypton Open Source Project | discontinued | 0       | 0      | 0            | none         | never      |
| LeafOS                      | unknown      | 0       | 0      | 0            | none         | never      |
| LeaOS                       | active       | 0       | 0      | 0            | none         | never      |
| LeaOS-OSS                   | active       | 0       | 0      | 0            | none         | never      |
| LegionOS                    | unknown      | 0       | 0      | 0            | none         | never      |
| LessAOSP                    | unknown      | 0       | 0      | 0            | none         | never      |
| LightningFastRom            | discontinued | 0       | 0      | 0            | none         | never      |
| LightningOS AOSP            | unknown      | 0       | 0      | 0            | none         | never      |
| LineageOS x CLO             | unknown      | 0       | 0      | 0            | none         | never      |
| LineageOS-Ext               | unknown      | 0       | 0      | 0            | none         | never      |
| Liquid Remix                | discontinued | 0       | 0      | 0            | none         | never      |
| LiquidSmooth                | discontinued | 0       | 0      | 0            | none         | never      |
| LLuvia OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| LMODroid                    | active       | 0       | 0      | 0            | none         | never      |
| LOS Modified                | unknown      | 0       | 0      | 0            | none         | never      |
| LumineDroid                 | unknown      | 0       | 0      | 0            | none         | never      |
| LunarUI                     | unknown      | 0       | 0      | 0            | none         | never      |
| madOS                       | discontinued | 0       | 0      | 0            | none         | never      |
| Magnus OS                   | discontinued | 0       | 0      | 0            | none         | never      |
| Mallu OS                    | discontinued | 0       | 0      | 0            | none         | never      |
| MicaOS                      | active       | 0       | 0      | 0            | none         | never      |
| Miku UI                     | active       | 0       | 0      | 0            | none         | never      |
| MinusOS                     | active       | 0       | 0      | 0            | none         | never      |
| MIUI ONE OS                 | discontinued | 0       | 0      | 0            | none         | never      |
| MIUI Pro                    | unknown      | 0       | 0      | 0            | none         | never      |
| MIUI TR                     | unknown      | 0       | 0      | 0            | none         | never      |
| MoKee ROM                   | discontinued | 0       | 0      | 0            | none         | never      |
| MSM Xtended                 | discontinued | 0       | 0      | 0            | none         | never      |
| nasgoros                    | unknown      | 0       | 0      | 0            | none         | never      |
| NavaDroid                   | unknown      | 0       | 0      | 0            | none         | never      |
| Neoteric-OS                 | unknown      | 0       | 0      | 0            | none         | never      |
| NervAOSP                    | unknown      | 0       | 0      | 0            | none         | never      |
| Nitrogen OS                 | discontinued | 0       | 0      | 0            | none         | never      |
| Nucleus OS                  | unknown      | 0       | 0      | 0            | none         | never      |
| Nusantara Project           | discontinued | 0       | 0      | 0            | none         | never      |
| Octavi OS                   | unknown      | 0       | 0      | 0            | none         | never      |
| OmniROM                     | discontinued | 0       | 0      | 0            | none         | never      |
| OrionOS                     | discontinued | 0       | 0      | 0            | none         | never      |
| PenguinOS                   | active       | 0       | 0      | 0            | none         | never      |
| PhoenixAOSP                 | discontinued | 0       | 0      | 0            | none         | never      |
| Pixel Blaster OS            | discontinued | 0       | 0      | 0            | none         | never      |
| Pixel Dust                  | discontinued | 0       | 0      | 0            | none         | never      |
| PixelBuilds                 | unknown      | 0       | 0      | 0            | none         | never      |
| PixelLines                  | unknown      | 0       | 0      | 0            | none         | never      |
| PixelOS-CLO                 | unknown      | 0       | 0      | 0            | none         | never      |
| PixelOS-GM                  | unknown      | 0       | 0      | 0            | none         | never      |
| PixelPlusUI                 | unknown      | 0       | 0      | 0            | none         | never      |
| POSP                        | unknown      | 0       | 0      | 0            | none         | never      |
| Project 404                 | active       | 0       | 0      | 0            | none         | never      |
| Project Arcana              | discontinued | 0       | 0      | 0            | none         | never      |
| Project CiRCLE              | unknown      | 0       | 0      | 0            | none         | never      |
| Project Elixir              | active       | 0       | 0      | 0            | none         | never      |
| Project Flare               | unknown      | 0       | 0      | 0            | none         | never      |
| Project Kaleidoscope        | discontinued | 0       | 0      | 0            | none         | never      |
| Project Kasumi              | discontinued | 0       | 0      | 0            | none         | never      |
| Project Mushroom            | discontinued | 0       | 0      | 0            | none         | never      |
| Project Nirwana             | unknown      | 0       | 0      | 0            | none         | never      |
| Project Radiant             | discontinued | 0       | 0      | 0            | none         | never      |
| Project Shinkai             | unknown      | 0       | 0      | 0            | none         | never      |
| Project Streak              | discontinued | 0       | 0      | 0            | none         | never      |
| Project Titanium            | discontinued | 0       | 0      | 0            | none         | never      |
| Project Zephyrus            | discontinued | 0       | 0      | 0            | none         | never      |
| Project-1CE                 | unknown      | 0       | 0      | 0            | none         | never      |
| ProjectEverest              | unknown      | 0       | 0      | 0            | none         | never      |
| ProjectLisa-AOSP            | unknown      | 0       | 0      | 0            | none         | never      |
| Proton AOSP                 | discontinued | 0       | 0      | 0            | none         | never      |
| Pulse-OS                    | unknown      | 0       | 0      | 0            | none         | never      |
| Raven AOSP                  | unknown      | 0       | 0      | 0            | none         | never      |
| RealizeUI                   | unknown      | 0       | 0      | 0            | none         | never      |
| Replicant                   | unknown      | 0       | 0      | 0            | none         | never      |
| Resurrection Remix OS       | discontinued | 0       | 0      | 0            | none         | never      |
| ResurrectionRemix-Revived   | discontinued | 0       | 0      | 0            | none         | never      |
| Revenge OS                  | discontinued | 0       | 0      | 0            | none         | never      |
| RevOS                       | discontinued | 0       | 0      | 0            | none         | never      |
| RiceDroid                   | discontinued | 0       | 0      | 0            | none         | never      |
| RohieOS                     | discontinued | 0       | 0      | 0            | none         | never      |
| RuriseOS                    | unknown      | 0       | 0      | 0            | none         | never      |
| rwiceAOSP                   | unknown      | 0       | 0      | 0            | none         | never      |
| Scorpion ROM                | discontinued | 0       | 0      | 0            | none         | never      |
| SerasaOS                    | unknown      | 0       | 0      | 0            | none         | never      |
| ShapeShift OS               | discontinued | 0       | 0      | 0            | none         | never      |
| SigmaDroid                  | unknown      | 0       | 0      | 0            | none         | never      |
| SkylineUI                   | discontinued | 0       | 0      | 0            | none         | never      |
| SoniUI                      | discontinued | 0       | 0      | 0            | none         | never      |
| SonyAOSP (SODP)             | unknown      | 0       | 0      | 0            | none         | never      |
| Spice OS                    | discontinued | 0       | 0      | 0            | none         | never      |
| Stag OS                     | discontinued | 0       | 0      | 0            | none         | never      |
| StatiX OS                   | active       | 0       | 0      | 0            | none         | never      |
| SunOS Project               | unknown      | 0       | 0      | 0            | none         | never      |
| Syberia OS                  | discontinued | 0       | 0      | 0            | none         | never      |
| TenXOS                      | discontinued | 0       | 0      | 0            | none         | never      |
| The Diva Project            | unknown      | 0       | 0      | 0            | none         | never      |
| The Parasite Project        | active       | 0       | 0      | 0            | none         | never      |
| The Pixel Project           | discontinued | 0       | 0      | 0            | none         | never      |
| The Styx Project            | discontinued | 0       | 0      | 0            | none         | never      |
| The XPerience Project       | active       | 0       | 0      | 0            | none         | never      |
| Tipsy OS                    | discontinued | 0       | 0      | 0            | none         | never      |
| Toxyc OS                    | discontinued | 0       | 0      | 0            | none         | never      |
| TugaPower                   | unknown      | 0       | 0      | 0            | none         | never      |
| UltimateOS                  | discontinued | 0       | 0      | 0            | none         | never      |
| UOTAN OS                    | unknown      | 0       | 0      | 0            | none         | never      |
| UrukDroid                   | discontinued | 0       | 0      | 0            | none         | never      |
| uwuAOSP                     | unknown      | 0       | 0      | 0            | none         | never      |
| Validus OS                  | discontinued | 0       | 0      | 0            | none         | never      |
| Viper OS                    | discontinued | 0       | 0      | 0            | none         | never      |
| VoidUI                      | discontinued | 0       | 0      | 0            | none         | never      |
| Watchdogs ROM               | unknown      | 0       | 0      | 0            | none         | never      |
| Weeb Projekt                | discontinued | 0       | 0      | 0            | none         | never      |
| Xdroid CAF                  | discontinued | 0       | 0      | 0            | none         | never      |
| Xdroid OS                   | active       | 0       | 0      | 0            | none         | never      |
| Xen AOSP                    | unknown      | 0       | 0      | 0            | none         | never      |
| Xenon HD                    | discontinued | 0       | 0      | 0            | none         | never      |
| xiaomi.eu                   | active       | 0       | 0      | 0            | none         | never      |
| YAAPex                      | unknown      | 0       | 0      | 0            | none         | never      |
| Yukina Supremacy            | unknown      | 0       | 0      | 0            | none         | never      |
