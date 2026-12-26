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
| Devices                                                  | 25,009 |
| ROM projects                                             | 274    |
| Device–ROM mappings                                      | 3,741  |
| Mappings with a build date                               | 2,409  |
| Mappings with an Android version                         | 2,195  |
| Mappings documenting relock supported                    | 104    |
| Mappings documenting relock unsupported                  | 317    |
| Mappings with a verified-boot statement                  | 43     |
| Mappings with evidence (a date, relock or verified boot) | 2,409  |
| Mappings whose source states official or unofficial      | 277    |
| Mappings the source marks legacy/unsupported             | 311    |

## Per ROM

`Devices` counts the pairs the source currently lists as supported;
`Legacy` counts pairs the source lists but marks legacy/unsupported, which
still appear in mappings and device pages. `With a build` is how many of the
ROM's current devices report a build date, out of `Devices`. `Roster updated`
is the newest commit in the project's tracked roster repository; `Last fetch`
is when the pipeline last read the source behind the ROM, not when its newest
build shipped.

| ROM                         | Status       | Devices | Legacy | With a build | Newest build | Roster updated | Last fetch |
| --------------------------- | ------------ | ------- | ------ | ------------ | ------------ | -------------- | ---------- |
| LineageOS for microG        | active       | 485     | 0      | 485          | 2026-12-26   | unknown        | 2026-12-26 |
| LineageOS                   | active       | 393     | 0      | 393          | 2026-12-26   | 2026-12-22     | 2026-12-26 |
| crDroid                     | active       | 337     | 0      | 337          | 2026-12-25   | 2026-12-25     | 2026-12-26 |
| /e/OS                       | active       | 264     | 36     | 0            | none         | unknown        | 2026-12-26 |
| DerpFest                    | active       | 151     | 0      | 151          | 2026-12-24   | 2026-12-24     | 2026-12-26 |
| Kali NetHunter              | active       | 143     | 0      | 0            | none         | unknown        | 2026-12-26 |
| Evolution X                 | active       | 128     | 29     | 128          | 2026-12-24   | 2026-12-26     | 2026-12-26 |
| Project Infinity X          | active       | 115     | 0      | 0            | none         | 2026-12-25     | 2026-12-26 |
| AlphaDroid                  | active       | 92      | 0      | 90           | 2026-11-16   | 2026-09-20     | 2026-12-26 |
| dotOS                       | discontinued | 84      | 0      | 0            | none         | 2022-09-18     | 2026-12-26 |
| Project Blaze               | discontinued | 74      | 0      | 0            | none         | 2025-01-12     | 2026-12-26 |
| RisingOS                    | active       | 72      | 0      | 0            | none         | 2026-12-24     | 2026-12-26 |
| AxionOS                     | active       | 69      | 0      | 0            | none         | 2026-12-25     | 2026-12-26 |
| Paranoid Android            | active       | 64      | 1      | 0            | none         | 2024-09-14     | 2026-12-26 |
| CorvusOS                    | discontinued | 63      | 0      | 0            | none         | 2022-11-27     | 2026-12-26 |
| iodéOS                      | active       | 62      | 0      | 0            | none         | unknown        | 2026-12-26 |
| BlissROMs                   | active       | 61      | 0      | 0            | none         | 2026-11-18     | 2026-12-26 |
| AfterlifeOS                 | active       | 59      | 1      | 0            | none         | 2026-05-03     | 2026-12-26 |
| Project Matrixx             | discontinued | 57      | 22     | 0            | none         | 2026-06-29     | 2026-12-26 |
| Carbon ROM                  | active       | 55      | 0      | 55           | 2026-10-29   | unknown        | 2026-12-26 |
| Lunaris AOSP                | active       | 54      | 0      | 54           | 2026-12-25   | 2026-12-26     | 2026-12-26 |
| SlimRoms                    | discontinued | 54      | 0      | 0            | none         | 2019-04-01     | 2026-12-26 |
| PixelExperience             | discontinued | 52      | 103    | 0            | none         | 2024-03-25     | 2026-12-26 |
| DroidX-UI                   | active       | 51      | 0      | 0            | none         | 2025-07-14     | 2026-12-26 |
| AOSiP                       | discontinued | 41      | 0      | 0            | none         | 2022-04-04     | 2026-12-26 |
| Nameless AOSP               | discontinued | 41      | 0      | 0            | none         | unknown        | 2026-12-26 |
| PixelOS                     | active       | 41      | 50     | 41           | 2026-12-25   | 2026-12-25     | 2026-12-26 |
| AospExtended                | discontinued | 37      | 0      | 0            | none         | 2022-05-18     | 2026-12-26 |
| SuperiorOS                  | unknown      | 37      | 0      | 37           | 2024-12-26   | 2024-12-26     | 2026-12-26 |
| Project Lighthouse          | discontinued | 34      | 0      | 0            | none         | 2022-05-13     | 2026-12-26 |
| PixysOS                     | active       | 33      | 2      | 0            | none         | 2024-09-27     | 2026-12-26 |
| MistOS                      | active       | 32      | 2      | 0            | none         | 2026-12-25     | 2026-12-26 |
| The Kraken Project          | discontinued | 31      | 14     | 0            | none         | 2022-03-02     | 2026-12-26 |
| CalyxOS                     | active       | 30      | 0      | 30           | 2026-12-08   | unknown        | 2026-12-26 |
| SparkOS                     | active       | 28      | 0      | 0            | none         | unknown        | 2026-12-26 |
| AXP.OS                      | active       | 26      | 0      | 0            | none         | 2026-05-27     | 2026-12-26 |
| Freaky OS                   | discontinued | 25      | 0      | 0            | none         | 2020-10-29     | 2026-12-26 |
| ArrowOS                     | discontinued | 24      | 0      | 0            | none         | 2024-03-28     | 2026-12-26 |
| GenesisOS                   | active       | 24      | 1      | 0            | none         | 2025-06-24     | 2026-12-26 |
| CherishOS                   | active       | 23      | 0      | 0            | none         | unknown        | 2026-12-26 |
| Havoc-OS                    | discontinued | 23      | 0      | 0            | none         | 2023-07-24     | 2026-12-26 |
| PixelStar                   | discontinued | 22      | 0      | 0            | none         | 2025-01-05     | 2026-12-26 |
| AwakenOS                    | active       | 21      | 3      | 0            | none         | 2024-06-16     | 2026-12-26 |
| CipherOS                    | active       | 21      | 0      | 21           | 2025-07-27   | unknown        | 2026-12-26 |
| PalladiumOS                 | discontinued | 20      | 0      | 0            | none         | 2022-03-31     | 2026-12-26 |
| PixelExtended               | active       | 20      | 3      | 20           | 2023-10-05   | 2026-12-21     | 2026-12-26 |
| Project PixelAge            | active       | 20      | 0      | 20           | 2025-06-10   | 2025-06-11     | 2026-12-26 |
| GrapheneOS                  | active       | 19      | 0      | 19           | 2026-12-16   | unknown        | 2026-12-26 |
| Clover                      | active       | 18      | 9      | 0            | none         | 2026-09-15     | 2026-12-26 |
| VoltageOS                   | active       | 17      | 0      | 17           | 2026-12-23   | 2026-12-24     | 2026-12-26 |
| YAAP AOSP                   | active       | 15      | 0      | 0            | none         | 2026-11-01     | 2026-12-26 |
| Black Iron Project          | active       | 14      | 0      | 0            | none         | 2026-05-18     | 2026-12-26 |
| ReloadedOS                  | unknown      | 13      | 0      | 0            | none         | 2021-10-01     | 2026-12-26 |
| AICP                        | active       | 10      | 0      | 0            | none         | 2025-11-23     | 2026-12-26 |
| CandyRoms                   | discontinued | 7       | 0      | 7            | 2021-08-29   | 2021-10-21     | 2026-12-26 |
| 2by2 Project                | active       | 6       | 0      | 0            | none         | 2026-06-16     | 2026-12-26 |
| Kenvyra                     | discontinued | 6       | 0      | 0            | none         | 2024-02-23     | 2026-12-26 |
| SomethingOS                 | discontinued | 6       | 0      | 0            | none         | 2024-07-25     | 2026-12-26 |
| WaveOS                      | discontinued | 6       | 0      | 0            | none         | 2021-06-16     | 2026-12-26 |
| ZeusOS                      | discontinued | 6       | 0      | 0            | none         | 2021-07-06     | 2026-12-26 |
| CatalystOS                  | discontinued | 5       | 0      | 0            | none         | 2023-04-25     | 2026-12-26 |
| Tequila OS                  | discontinued | 5       | 34     | 0            | none         | 2024-03-22     | 2026-12-26 |
| BaikalOS                    | active       | 4       | 0      | 4            | 2025-11-07   | 2025-11-07     | 2026-12-26 |
| WitAqua                     | active       | 4       | 1      | 4            | 2025-02-27   | 2025-03-07     | 2026-12-26 |
| EtherealOS                  | active       | 3       | 0      | 0            | none         | 2025-10-21     | 2026-12-26 |
| Project Sakura              | active       | 3       | 0      | 0            | none         | 2026-09-30     | 2026-12-26 |
| AIM ROM                     | discontinued | 2       | 0      | 0            | none         | 2020-04-13     | 2026-12-26 |
| Halogen OS                  | active       | 2       | 0      | 2            | 2026-12-21   | unknown        | 2026-12-26 |
| Abhix MIUI                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AetheriaOS                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AetherOS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Alch3myOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AlrightOS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Altair ROM                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AmogOS Rom                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AmyROM                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AncientOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Androidfuckery              | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AOKP                        | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| AOSDP                       | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Aquari OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| AquariumUI                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ArfoxOS                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ASCP                        | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ASCP OSS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AstralOS Project            | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Atomic OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| AuroraDroid                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AviumUI                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| AyakaUI                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| BananaDroid                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| BeastROMs                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| BenzeneOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Benzo ROM                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Bianca Project              | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| BodyOS                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Bootleggers ROM             | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| BsdkOS                      | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| CaesiumOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| CAF Extended                | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Cesium OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| chaoticOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| CharaROM                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| CharlieOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Citrus CAF                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| ClownUI                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ColtOS                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ConquerOS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| CortenaOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Cosmic OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| CyanogenMod                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Cygnus ROM                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Cypher OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| DarwinAOSP                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Descendant X                | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Dirty Unicorns              | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| DivestOS                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Edith-AOSP                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| EliteRoms                   | active       | 0       | 0      | 0            | none         | unknown        | never      |
| ElytraOS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Eternity OS                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| euclidOS                    | active       | 0       | 0      | 0            | none         | unknown        | never      |
| EunoiaOS                    | active       | 0       | 0      | 0            | none         | unknown        | never      |
| Evervolv                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ExTHmUI                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| FeatherOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| FeatherROM                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Ferrum OS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| FireHound                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Flamingo OS                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Floko ROM                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Fluent-AOSP                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Fluid OS                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Fork LineageOS              | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| fortuneOS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Frosty                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Fundamental OS              | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Fusion OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| GhostOS                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Good4Nothing-AOSP           | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Halcyon                     | active       | 0       | 0      | 0            | none         | unknown        | never      |
| Halcyon - Calla Lily        | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HaloUI                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HentaiOS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HertzifyOS                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HyconOS                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Hyper Mint                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HyperArt                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HyperIN                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HyperOS Reborn              | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| HyperVN                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| HyperVoltron                | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| IchthysOS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Ion OS                      | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| IronOS Project              | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Jaguar ROM                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Kang OS                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| KleeUI                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Komodo OS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Krypton Open Source Project | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| LeafOS                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| LeaOS                       | active       | 0       | 0      | 0            | none         | unknown        | never      |
| LeaOS-OSS                   | active       | 0       | 0      | 0            | none         | unknown        | never      |
| LegionOS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| LessAOSP                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| LightningFastRom            | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| LightningOS AOSP            | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| LineageOS x CLO             | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| LineageOS-Ext               | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Liquid Remix                | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| LiquidSmooth                | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| LLuvia OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| LMODroid                    | active       | 0       | 0      | 0            | none         | unknown        | never      |
| LOS Modified                | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| LumineDroid                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| LunarUI                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| madOS                       | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Magnus OS                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Mallu OS                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| MicaOS                      | active       | 0       | 0      | 0            | none         | unknown        | never      |
| Miku UI                     | active       | 0       | 0      | 0            | none         | unknown        | never      |
| MinusOS                     | active       | 0       | 0      | 0            | none         | unknown        | never      |
| MIUI ONE OS                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| MIUI Pro                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| MIUI TR                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| MoKee ROM                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| MSM Xtended                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| nasgoros                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| NavaDroid                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Neoteric-OS                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| NervAOSP                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Nitrogen OS                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Nucleus OS                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Nusantara Project           | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Octavi OS                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| OmniROM                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| OrionOS                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| PenguinOS                   | active       | 0       | 0      | 0            | none         | unknown        | never      |
| PhoenixAOSP                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Pixel Blaster OS            | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Pixel Dust                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| PixelBuilds                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| PixelLines                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| PixelOS-CLO                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| PixelOS-GM                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| PixelPlusUI                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| POSP                        | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Project 404                 | active       | 0       | 0      | 0            | none         | unknown        | never      |
| Project Arcana              | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project CiRCLE              | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Project Elixir              | active       | 0       | 0      | 0            | none         | unknown        | never      |
| Project Flare               | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Project Kaleidoscope        | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project Kasumi              | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project Mushroom            | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project Nirwana             | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Project Radiant             | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project Shinkai             | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Project Streak              | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project Titanium            | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project Zephyrus            | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Project-1CE                 | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ProjectEverest              | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ProjectLisa-AOSP            | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Proton AOSP                 | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Pulse-OS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Raven AOSP                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| RealizeUI                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Replicant                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Resurrection Remix OS       | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| ResurrectionRemix-Revived   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Revenge OS                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| RevOS                       | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| RiceDroid                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| RohieOS                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| RuriseOS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| rwiceAOSP                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Scorpion ROM                | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| SerasaOS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| ShapeShift OS               | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| SigmaDroid                  | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| SkylineUI                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| SoniUI                      | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| SonyAOSP (SODP)             | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Spice OS                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Stag OS                     | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| StatiX OS                   | active       | 0       | 0      | 0            | none         | unknown        | never      |
| SunOS Project               | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Syberia OS                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| TenXOS                      | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| The Diva Project            | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| The Parasite Project        | active       | 0       | 0      | 0            | none         | unknown        | never      |
| The Pixel Project           | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| The Styx Project            | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| The XPerience Project       | active       | 0       | 0      | 0            | none         | unknown        | never      |
| Tipsy OS                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Toxyc OS                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| TugaPower                   | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| UltimateOS                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| UOTAN OS                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| UrukDroid                   | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| uwuAOSP                     | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Validus OS                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Viper OS                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| VoidUI                      | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Watchdogs ROM               | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Weeb Projekt                | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Xdroid CAF                  | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| Xdroid OS                   | active       | 0       | 0      | 0            | none         | unknown        | never      |
| Xen AOSP                    | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Xenon HD                    | discontinued | 0       | 0      | 0            | none         | unknown        | never      |
| xiaomi.eu                   | active       | 0       | 0      | 0            | none         | unknown        | never      |
| YAAPex                      | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
| Yukina Supremacy            | unknown      | 0       | 0      | 0            | none         | unknown        | never      |
