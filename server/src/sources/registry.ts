import type { NormalizedRomDevice } from "../normalized.ts";
import { createParser, selectors } from "./adapter.ts";
import type { DeviceSource, LifecycleConfig } from "./adapter.ts";
import { parseAICP } from "./aicp.ts";
import { parseAlphaDroid, parseAlphaDroidJson } from "./alphadroid.ts";
import { parseBaikalOS } from "./baikalos.ts";
import { parseAxpOs } from "./axp-os.ts";
import { parseAxionOs } from "./axionos.ts";
import { parseBlackIron } from "./blackiron.ts";
import { parseCalyxOS } from "./calyxos.ts";
import { parseCandyRoms } from "./candyroms.ts";
import { parseCarbonRom } from "./carbon.ts";
import { parseCipheros } from "./cipheros.ts";
import { parseArrowOS } from "./arrowos.ts";
import { parseEos, parseFrozenEos } from "./eos.ts";
import { parseEvolutionX } from "./evolutionx.ts";
import { parseGrapheneOS } from "./grapheneos.ts";
import { parseHalogenOS } from "./halogenos.ts";
import { parseHavocOS } from "./havocos.ts";
import { parseIode, parseIodeHtml } from "./iode.ts";
import { parseKaliNetHunter } from "./kali-nethunter.ts";
import { parseKenvyra } from "./kenvyra.ts";
import { parseLineageOS } from "./lineageos.ts";
import { parseLineageOSMicroG } from "./lineageos-microg.ts";
import { parseNamelessAosp } from "./nameless-aosp.ts";
import { parsePixelExperience } from "./pixelexperience.ts";
import { parsePixelOS } from "./pixelos.ts";
import { parseProjectBlaze } from "./project-blaze.ts";
import { parseRisingOS } from "./risingos.ts";
import { parseSparkOS } from "./sparkos.ts";
import { parseSuperiorOS } from "./superioros.ts";
import { parseTequilaOS } from "./tequila.ts";
import { parseVoltageOS } from "./voltageos.ts";
import { parseYaap } from "./yaap.ts";

export interface SourceAdapter {
  id: string;
  romName: string;
  file: string;
  parse: (raw: string) => NormalizedRomDevice[];
}

function activeLifecycle(sourceUrl: string, field = "active"): LifecycleConfig {
  return {
    field,
    sourceUrl,
    values: {
      true: { status: "supported", summary: "active" },
      false: { status: "unsupported", summary: "inactive" },
    },
  };
}

function deprecatedLifecycle(sourceUrl: string): LifecycleConfig {
  return {
    field: "deprecated",
    sourceUrl,
    values: {
      true: { status: "unsupported", summary: "deprecated" },
      false: { status: "supported", summary: "not deprecated" },
    },
  };
}

// Sources that may legitimately parse to zero records (e.g. a paused project).
// Everything else failing to parse is treated as breakage.
export const ALLOWED_EMPTY_FILES = new Set<string>([
  // Frozen /e/OS branch snapshots: raw provenance only, never published.
  "eos-v1-s.yml",
  "eos-v1-t.yml",
  "eos-a14.yml",
  "eos-a15.yml",
  "eos-a16.yml",
]);

export type PublishedFact =
  | "buildDate"
  | "securityPatch"
  | "androidVersion"
  | "buildKind"
  | "lifecycle"
  | "relock";

// Facts each snapshot is known to carry. A parser that stops finding one is
// breakage, not a quiet gap: the source shape changed, or the wording the
// parser keys on did. The dataset test fails instead of the field silently
// turning into `null` for every record. A source that genuinely stops
// publishing a fact is removed here in the same change that accepts the loss.
export const EXPECTED_FIELDS: Record<
  string,
  Partial<Record<PublishedFact, boolean>>
> = {
  "2by2.json": { androidVersion: true },
  "alphadroid.json": {
    buildDate: true,
    securityPatch: true,
    androidVersion: true,
    buildKind: true,
  },
  "afterlifeos.json": { lifecycle: true },
  "aospextended.json": { androidVersion: true },
  "awakenos.json": { lifecycle: true },
  "axionos.json": { lifecycle: true },
  "axp-os.json": { androidVersion: true, relock: true },
  "baikalos.json": { buildDate: true, buildKind: true },
  "calyxos.html": { buildDate: true },
  "candyroms.json": {
    buildDate: true,
    buildKind: true,
    androidVersion: true,
  },
  "carbon.html": { buildDate: true },
  "catalyst.json": { lifecycle: true },
  "cipheros.html": { buildDate: true, androidVersion: true },
  "clover.json": { lifecycle: true },
  "crdroid.json": {
    buildDate: true,
    securityPatch: true,
    androidVersion: true,
  },
  "derpfest.json": {
    buildDate: true,
    buildKind: true,
    androidVersion: true,
  },
  "droidxui.json": { lifecycle: true },
  "eos.json": {
    androidVersion: true,
    buildKind: true,
    lifecycle: true,
  },
  "evolutionx.json": { buildDate: true, androidVersion: true, lifecycle: true },
  "genesisos.json": { lifecycle: true },
  "grapheneos.json": { buildDate: true, securityPatch: true },
  "halogenos.html": { buildDate: true },
  "iode.html": { buildKind: true, androidVersion: true },
  "kraken.json": { lifecycle: true },
  "lineageos.json": {
    buildDate: true,
    securityPatch: true,
    androidVersion: true,
  },
  "lineageos-microg.html": { buildDate: true, androidVersion: true },
  "lunaris.json": {
    buildDate: true,
    securityPatch: true,
    androidVersion: true,
    buildKind: true,
    lifecycle: true,
  },
  "matrixx.json": { lifecycle: true },
  "mistos.json": { lifecycle: true },
  "palladium.json": { lifecycle: true },
  "paranoidandroid.json": { lifecycle: true },
  "pixelexperience.json": { androidVersion: true, lifecycle: true },
  "pixelextended.json": {
    buildDate: true,
    androidVersion: true,
    lifecycle: true,
  },
  "pixelos.json": { buildDate: true, androidVersion: true, lifecycle: true },
  "pixelstar.json": { lifecycle: true },
  "pixysos.json": { lifecycle: true },
  "sakura.json": { lifecycle: true },
  "projectpixelage.json": {
    buildDate: true,
    buildKind: true,
    androidVersion: true,
  },
  "sparkos.html": { lifecycle: true },
  "superioros.json": { buildDate: true, androidVersion: true },
  "tequila.json": { lifecycle: true },
  "voltageos.json": { buildDate: true },
  "waveos.json": { androidVersion: true },
  "witaqua.json": { buildDate: true, androidVersion: true, lifecycle: true },
  "yaap.json": { lifecycle: true },
};

// Facts each snapshot publishes for every record that has a build. Requiring
// only "at least one" hides a partial parser or fetch failure; these are the
// fields where a missing value on any built record is breakage. A record
// without a build has no build metadata by definition, so it is not checked.
export const COMPLETE_FIELDS: Record<string, readonly PublishedFact[]> = {
  "2by2.json": ["androidVersion"],
  "alphadroid.json": ["buildDate"],
  "axp-os.json": ["androidVersion"],
  "baikalos.json": ["buildDate", "buildKind"],
  "calyxos.html": ["buildDate"],
  "candyroms.json": ["buildDate", "buildKind", "androidVersion"],
  "carbon.html": ["buildDate"],
  "cipheros.html": ["buildDate", "androidVersion"],
  "crdroid.json": ["buildDate"],
  "derpfest.json": ["buildDate", "androidVersion"],
  "eos.json": ["relock", "androidVersion"],
  "evolutionx.json": ["buildDate", "androidVersion"],
  "grapheneos.json": ["buildDate", "securityPatch"],
  "halogenos.html": ["buildDate"],
  "iode.html": ["relock", "buildKind", "androidVersion"],
  "lineageos.json": ["buildDate", "securityPatch", "androidVersion"],
  "lineageos-microg.html": ["buildDate"],
  "lunaris.json": ["buildDate"],
  "mistos.json": ["lifecycle"],
  "pixelexperience.json": ["androidVersion", "lifecycle"],
  "pixelextended.json": ["buildDate", "androidVersion"],
  "pixelos.json": ["buildDate", "androidVersion"],
  "projectpixelage.json": ["buildDate", "buildKind", "androidVersion"],
  "sparkos.html": ["lifecycle"],
  "superioros.json": ["buildDate", "androidVersion"],
  "voltageos.json": ["buildDate"],
  "waveos.json": ["androidVersion"],
  "witaqua.json": ["buildDate", "androidVersion"],
};

/** `buildKind` is a tri-state, so its presence is a known value, not truthiness. */
export function hasPublishedFact(
  record: Pick<
    NormalizedRomDevice,
    | "buildDate"
    | "securityPatch"
    | "androidVersion"
    | "buildKind"
    | "lifecycle"
    | "relock"
  >,
  fact: PublishedFact,
): boolean {
  return fact === "buildKind"
    ? record.buildKind !== "unknown"
    : Boolean(record[fact]);
}

const configs: DeviceSource[] = [
  {
    id: "afterlifeos",
    romName: "AfterlifeOS",
    file: "afterlifeos.json",
    select: selectors.devices("devices"),
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/AfterlifeOS/device_afterlife_ota/blob/16.2/devices.json",
    lifecycle: {
      field: "status",
      sourceUrl:
        "https://github.com/AfterlifeOS/device_afterlife_ota/blob/16.2/devices.json",
      values: {
        active: { status: "supported", summary: "Active" },
        inactive: { status: "unsupported", summary: "Inactive" },
      },
    },
  },
  {
    id: "aospextended",
    romName: "AospExtended",
    file: "aospextended.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    androidVersion: ["supported_versions[].version_name"],
    referenceUrl: ["supported_versions[].xda_thread"],
    referencePage:
      "https://github.com/AospExtended/official_devices/blob/main/devices.json",
    // Alternate codenames for devices already in the registry.
    codenameCorrections: { I006D: "sake", denniz: "op6893" },
  },
  {
    id: "awakenos",
    romName: "AwakenOS",
    file: "awakenos.json",
    select: selectors.devices("devices"),
    name: ["model"],
    brand: ["vendor"],
    referencePage: "https://awakenos.vercel.app/downloads/{codename}",
    lifecycle: activeLifecycle(
      "https://github.com/Project-Awaken/official_devices/blob/ursa/devices.json",
    ),
  },
  {
    id: "blissroms",
    romName: "BlissROMs",
    file: "blissroms.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    referenceUrl: ["supported_versions[].support_thread"],
    referencePage: "https://blissroms.org/downloads/{codename}",
  },
  {
    id: "cherishos",
    romName: "CherishOS",
    file: "cherishos.json",
    select: selectors.devices("data"),
    name: ["name"],
    brand: ["brand"],
    referenceUrl: ["downloadUrl"],
    referencePage: "https://cherishos.com/devices/{codename}",
  },
  {
    id: "clover",
    romName: "Clover",
    file: "clover.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    referencePage: "https://thecloverproject.com/download/{codename}",
    lifecycle: {
      field: "status",
      sourceUrl:
        "https://github.com/The-Clover-Project/TheCloverProject.com/blob/main/data/devices.json",
      values: {
        stable: { status: "supported", summary: "Stable" },
        discontinued: { status: "unsupported", summary: "Discontinued" },
      },
    },
    // The roster spells this device `Asteroids`, but the site's route is
    // lowercase: the capitalized URL 404s and the reference check dropped it.
    codenameCorrections: { Asteroids: "asteroids" },
  },
  {
    id: "corvusos",
    romName: "CorvusOS",
    file: "corvusos.json",
    select: selectors.grouped(["Rom Generic", "Phh"]),
    name: ["device"],
    brandCorrections: { payton: "Motorola" },
    // The project's download host is dead; cite the pinned roster file.
    referencePage:
      "https://github.com/CorvusRom-Devices/jenkins/blob/main/devices.json",
  },
  {
    id: "crdroid",
    romName: "crDroid",
    file: "crdroid.json",
    select: selectors.array,
    name: ["device"],
    brand: ["oem"],
    referenceUrl: ["devicePage", "forum", "sourceUrl"],
    buildDate: ["timestamp"],
    securityPatch: ["os_patch_level"],
    androidSdkLevel: ["os_sdk_level"],
    androidVersion: ["androidVersion"],
  },
  {
    id: "derpfest",
    romName: "DerpFest",
    file: "derpfest.json",
    select: selectors.array,
    name: ["displayName"],
    // The folder is derived from the build URL, so it is a class B citation and
    // must be probed: a project that removes a device deletes its folder.
    referenceUrl: ["reference"],
    referencePage: "https://derpfest.org/devices-index.json",
    referenceKind: "derived",
    buildDate: ["latest.datetime"],
    // DerpFest's latest version tracks the Android release (`v17`, `16.2`).
    androidVersion: ["latest.version"],
    // `latest.romtype` is usually `Official`; a few entries carry a flavour
    // (`Gapps`, `Vanilla`) instead, which is no official/unofficial statement.
    buildKind: ["latest.romtype"],
    // DerpFest's override data mislabels `lunaa` as "Motorola Moto G9"; the
    // codename is the Realme GT Master Edition (Moto G9 is `guamp`).
    nameCorrections: { lunaa: "Realme GT Master Edition" },
  },
  {
    id: "dotos",
    romName: "dotOS",
    file: "dotos.json",
    select: selectors.grouped(["GSI (Universal Builds)"]),
    referencePage: "https://www.droidontime.com/devices/{codename}",
  },
  {
    id: "droidxui",
    romName: "DroidX-UI",
    file: "droidxui.json",
    select: selectors.array,
    name: ["model"],
    brand: ["vendor"],
    referencePage:
      "https://github.com/DroidX-UI-Devices/vendor_droidxOTA/blob/15/devices.json",
    lifecycle: activeLifecycle(
      "https://github.com/DroidX-UI-Devices/vendor_droidxOTA/blob/15/devices.json",
    ),
  },
  {
    id: "lunaris",
    romName: "Lunaris AOSP",
    file: "lunaris.json",
    select: selectors.array,
    brand: ["oem"],
    referenceUrl: ["forum", "sourceUrl"],
    buildDate: ["timestamp"],
    securityPatch: ["os_patch_level"],
    androidSdkLevel: ["os_sdk_level"],
    buildKind: ["buildtype"],
    lifecycle: {
      field: "currently_maintained",
      sourceUrlField: "sourceUrl",
      values: {
        true: { status: "supported", summary: "currently maintained" },
        false: {
          status: "unsupported",
          summary: "not currently maintained",
        },
      },
    },
  },
  {
    id: "matrixx",
    romName: "Project Matrixx",
    file: "matrixx.json",
    select: selectors.devices("devices"),
    name: ["model"],
    brand: ["vendor"],
    referencePage:
      "https://github.com/Matrixx-Devices/official_devices/blob/16.0/devices.json",
    lifecycle: activeLifecycle(
      "https://github.com/Matrixx-Devices/official_devices/blob/16.0/devices.json",
    ),
  },
  {
    id: "mistos",
    romName: "MistOS",
    file: "mistos.json",
    select: selectors.devices("devices"),
    name: ["deviceName"],
    brand: ["OEM"],
    referencePage:
      "https://github.com/MistOS-Devices/official_devices/blob/16.2/buildDevices.json",
    lifecycle: activeLifecycle(
      "https://github.com/MistOS-Devices/official_devices/blob/16.2/buildDevices.json",
      "enabled",
    ),
  },
  {
    id: "paranoidandroid",
    romName: "Paranoid Android",
    file: "paranoidandroid.json",
    select: selectors.devices("devices"),
    name: ["name"],
    brand: ["manufacturer"],
    codenameCorrections: { davinci: "AI2202_QLC" },
    referenceUrl: ["xda_thread"],
    referencePage: "https://github.com/AOSPA/ota/blob/master/devices",
    lifecycle: activeLifecycle(
      "https://github.com/AOSPA/ota/blob/master/devices",
    ),
  },
  {
    id: "pixelextended",
    romName: "PixelExtended",
    file: "pixelextended.json",
    select: selectors.array,
    name: ["device_name"],
    referenceUrl: ["forum_url", "xda_thread", "sourceUrl"],
    buildDate: ["datetime"],
    androidVersion: ["version"],
    lifecycle: {
      field: "status",
      sourceUrlField: "sourceUrl",
      values: {
        active: { status: "supported", summary: "Active" },
        "not-maintained": {
          status: "unsupported",
          summary: "Not-Maintained",
        },
      },
    },
  },
  {
    id: "pixysos",
    romName: "PixysOS",
    file: "pixysos.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    referenceUrl: ["supported_bases[].xda_thread"],
    referencePage: "https://pixysos.com/{codename}",
    lifecycle: {
      field: "supported_bases[].status",
      sourceUrl:
        "https://github.com/PixysOS/official_devices/blob/master/devices.json",
      values: {
        deprecated: { status: "unsupported", summary: "deprecated" },
      },
    },
  },
  {
    id: "projectinfinityx",
    romName: "Project Infinity X",
    file: "projectinfinityx.json",
    select: selectors.array,
    name: ["devicemodel"],
    referencePage: "https://projectinfinity-x.com/downloads/{codename}",
  },
  {
    id: "projectpixelage",
    romName: "Project PixelAge",
    file: "projectpixelage.json",
    select: selectors.array,
    referencePage:
      "https://sourceforge.net/projects/projectpixelage/files/{codename}/",
    buildDate: ["datetime"],
    buildKind: ["romtype"],
    androidVersionFromFilename: {
      path: ["filename"],
      pattern: /^ProjectPixelage-v\d+(?:\.\d+)*-[^-]+-(\d{1,2})\.\d+-/,
    },
  },
  {
    id: "2by2-project",
    romName: "2by2 Project",
    file: "2by2.json",
    select: selectors.devices("devices"),
    name: ["name"],
    brand: ["manufacturer"],
    androidVersion: ["version"],
    referencePage:
      "https://github.com/2by2-Project/android_vendor_2by2-ota/blob/main/devices.json",
  },
  {
    id: "2by2-project",
    romName: "2by2 Project",
    file: "2by2-legacy.json",
    select: selectors.devices("devices"),
    name: ["name"],
    brand: ["manufacturer"],
    referencePage:
      "https://github.com/2by2-Project/vendor_2by2-ota/blob/main/devices.json",
  },
  {
    id: "project-sakura",
    romName: "Project Sakura",
    file: "sakura.json",
    select: selectors.arrayEnabled("active"),
    name: ["name"],
    brand: ["brand"],
    referencePage: "https://github.com/ProjectSakura/OTA/blob/16/devices.json",
    lifecycle: activeLifecycle(
      "https://github.com/ProjectSakura/OTA/blob/16/devices.json",
    ),
  },
  {
    id: "witaqua",
    romName: "WitAqua",
    file: "witaqua.json",
    select: selectors.devices("devices"),
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/WitAqua/WitAquaOTA/blob/main/data/devices.json",
    buildDate: ["datetime"],
    androidVersion: ["latestAndroidVersion"],
    lifecycle: deprecatedLifecycle(
      "https://github.com/WitAqua/WitAquaOTA/blob/main/data/devices.json",
    ),
  },
  {
    id: "genesisos",
    romName: "GenesisOS",
    file: "genesisos.json",
    select: selectors.devices("devices"),
    name: ["name"],
    referencePage:
      "https://github.com/GenesisOS/Website-Data/blob/v2/devices/DeviceList.json",
    lifecycle: {
      field: "isMaintained",
      sourceUrl:
        "https://github.com/GenesisOS/Website-Data/blob/v2/devices/DeviceList.json",
      values: {
        true: { status: "supported", summary: "maintained" },
        false: { status: "unsupported", summary: "not maintained" },
      },
    },
  },
  {
    id: "etherealos",
    romName: "EtherealOS",
    file: "etherealos.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/Ethereal-OS/Ethereal-Devices/blob/A14/devices.json",
  },
  {
    id: "pixelstar",
    romName: "PixelStar",
    file: "pixelstar.json",
    select: selectors.devices("devices", { enabledKey: "active" }),
    name: ["model"],
    brand: ["vendor"],
    referencePage:
      "https://github.com/Project-PixelStar/official_devices/blob/15/devices.json",
    lifecycle: activeLifecycle(
      "https://github.com/Project-PixelStar/official_devices/blob/15/devices.json",
    ),
  },
  {
    id: "somethingos",
    romName: "SomethingOS",
    file: "somethingos.json",
    select: selectors.devices("devices"),
    name: ["name"],
    brand: ["manufacturer"],
    referencePage:
      "https://github.com/SomethingOS/website_devices/blob/main/devices.json",
  },
  {
    id: "the-kraken-project",
    romName: "The Kraken Project",
    file: "kraken.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/AOSPK/official_devices/blob/master/devices.json",
    lifecycle: deprecatedLifecycle(
      "https://github.com/AOSPK/official_devices/blob/master/devices.json",
    ),
  },
  {
    id: "project-lighthouse",
    romName: "Project Lighthouse",
    file: "lighthouse.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/lighthouse-os/official_devices/blob/sailboat/official_devices.json",
  },
  {
    id: "palladiumos",
    romName: "PalladiumOS",
    file: "palladium.json",
    select: selectors.arrayEnabled("active"),
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/Palladium-OS/official_devices/blob/12.1/devices/official_devices.json",
    lifecycle: activeLifecycle(
      "https://github.com/Palladium-OS/official_devices/blob/12.1/devices/official_devices.json",
    ),
  },
  {
    id: "catalystos",
    romName: "CatalystOS",
    file: "catalyst.json",
    select: selectors.arrayEnabled("active"),
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/catalyst-android/OTA/blob/13/devices.json",
    lifecycle: activeLifecycle(
      "https://github.com/catalyst-android/OTA/blob/13/devices.json",
    ),
  },
  // 2021-and-older rosters, kept as last-known support for discontinued
  // projects. The file dates are recorded in DATASET.md.
  {
    id: "aosip",
    romName: "AOSiP",
    file: "aosip.json",
    select: selectors.array,
    name: ["device"],
    // The roster has no brand field and names this one after its maker, which
    // would put the Nexus 5X under LG instead of Google.
    brandCorrections: { bullhead: "Google" },
    referencePage: "https://github.com/AOSiP/api/blob/master/devices.json",
  },
  {
    id: "slimroms",
    romName: "SlimRoms",
    file: "slimroms.json",
    select: selectors.array,
    codename: ["devicename"],
    name: ["description"],
    brand: ["manufacturer"],
    // The roster omits the variant suffix the registry uses to tell the
    // Wi-Fi tablet from its LTE sibling.
    nameCorrections: { flounder: "Nexus 9 (Wi-Fi)" },
    referencePage:
      "https://github.com/slimroms/slimroms.github.io/blob/master/data/devices.json",
  },
  {
    id: "reloadedos",
    romName: "ReloadedOS",
    file: "reloadedos.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/ReloadedOS/official_devices/blob/master/device.json",
  },
  {
    id: "zeusos",
    romName: "ZeusOS",
    file: "zeusos.json",
    select: selectors.array,
    name: ["device"],
    referencePage:
      "https://github.com/Zeus-OS/website_data/blob/main/devices.json",
  },
  {
    id: "waveos",
    romName: "WaveOS",
    file: "waveos.json",
    select: selectors.array,
    name: ["name"],
    brand: ["brand"],
    androidVersion: ["latest_version"],
    referencePage:
      "https://github.com/Wave-Project/website-api/blob/main/devices.json",
  },
  {
    id: "aim-rom",
    romName: "AIM ROM",
    file: "aim-rom.json",
    select: selectors.array,
    // The roster carries no model names, only the codename it repeats.
    codename: ["devicename"],
    brand: ["manufacturer"],
    referencePage:
      "https://github.com/AIMROM/aimrom.github.io/blob/master/json/devices.json",
  },
  {
    id: "freaky-os",
    romName: "Freaky OS",
    file: "freaky-os.json",
    select: selectors.devices("response"),
    name: ["name"],
    brand: ["brand"],
    referencePage:
      "https://github.com/FreakyOS/ota_config/blob/still_alive/devices.json",
  },
];

// Sources whose raw shape does not fit the config adapter.
const specialSources: SourceAdapter[] = [
  {
    id: "pixelexperience",
    romName: "PixelExperience",
    file: "pixelexperience.json",
    parse: parsePixelExperience,
  },
  {
    id: "pixelos",
    romName: "PixelOS",
    file: "pixelos.json",
    parse: parsePixelOS,
  },
  { id: "aicp", romName: "AICP", file: "aicp.txt", parse: parseAICP },
  {
    id: "candyroms",
    romName: "CandyRoms",
    file: "candyroms.json",
    parse: parseCandyRoms,
  },
  {
    id: "axp-os",
    romName: "AXP.OS",
    file: "axp-os.json",
    parse: parseAxpOs,
  },
  {
    id: "axionaosp",
    romName: "AxionOS",
    file: "axionos.json",
    parse: parseAxionOs,
  },
  {
    id: "alphadroid",
    romName: "AlphaDroid",
    file: "alphadroid.md",
    parse: parseAlphaDroid,
  },
  {
    id: "alphadroid",
    romName: "AlphaDroid",
    file: "alphadroid.json",
    parse: parseAlphaDroidJson,
  },
  {
    id: "calyxos",
    romName: "CalyxOS",
    file: "calyxos.html",
    parse: parseCalyxOS,
  },
  {
    id: "arrowos",
    romName: "ArrowOS",
    file: "arrowos.txt",
    parse: parseArrowOS,
  },
  {
    id: "havocos",
    romName: "Havoc-OS",
    file: "havocos.txt",
    parse: parseHavocOS,
  },
  {
    id: "risingos",
    romName: "RisingOS",
    file: "risingos.md",
    parse: parseRisingOS,
  },
  {
    id: "superioros",
    romName: "SuperiorOS",
    file: "superioros.json",
    parse: parseSuperiorOS,
  },
  {
    id: "kenvyra",
    romName: "Kenvyra",
    file: "kenvyra.json",
    parse: parseKenvyra,
  },
  {
    id: "kali-nethunter",
    romName: "Kali NetHunter",
    file: "kali-nethunter.yml",
    parse: parseKaliNetHunter,
  },
  {
    id: "lineageos",
    romName: "LineageOS",
    file: "lineageos.json",
    parse: parseLineageOS,
  },
  {
    id: "lineageos-microg",
    romName: "LineageOS for microG",
    file: "lineageos-microg.html",
    parse: parseLineageOSMicroG,
  },
  {
    id: "nameless-aosp",
    romName: "Nameless AOSP",
    file: "nameless-aosp.html",
    parse: parseNamelessAosp,
  },
  {
    id: "nameless-aosp",
    romName: "Nameless AOSP",
    file: "nameless-clo.html",
    parse: parseNamelessAosp,
  },
  {
    id: "evolutionx",
    romName: "Evolution X",
    file: "evolutionx.json",
    parse: parseEvolutionX,
  },
  {
    id: "grapheneos",
    romName: "GrapheneOS",
    file: "grapheneos.json",
    parse: parseGrapheneOS,
  },
  {
    id: "halogen-os",
    romName: "Halogen OS",
    file: "halogenos.html",
    parse: parseHalogenOS,
  },
  { id: "iode", romName: "iodéOS", file: "iode.json", parse: parseIode },
  { id: "iode", romName: "iodéOS", file: "iode.html", parse: parseIodeHtml },
  {
    id: "eos",
    romName: "/e/OS",
    file: "eos-v1-s.yml",
    parse: parseFrozenEos,
  },
  {
    id: "eos",
    romName: "/e/OS",
    file: "eos-v1-t.yml",
    parse: parseFrozenEos,
  },
  {
    id: "eos",
    romName: "/e/OS",
    file: "eos-a14.yml",
    parse: parseFrozenEos,
  },
  {
    id: "eos",
    romName: "/e/OS",
    file: "eos-a15.yml",
    parse: parseFrozenEos,
  },
  {
    id: "eos",
    romName: "/e/OS",
    file: "eos-a16.yml",
    parse: parseFrozenEos,
  },
  {
    id: "eos",
    romName: "/e/OS",
    file: "eos.json",
    parse: parseEos,
  },
  {
    id: "yaap-aosp",
    romName: "YAAP AOSP",
    file: "yaap.json",
    parse: parseYaap,
  },
  {
    id: "baikalos",
    romName: "BaikalOS",
    file: "baikalos.json",
    parse: parseBaikalOS,
  },
  {
    id: "black-iron-project",
    romName: "Black Iron Project",
    file: "blackiron.json",
    parse: parseBlackIron,
  },
  {
    id: "sparkos",
    romName: "SparkOS",
    file: "sparkos.html",
    parse: parseSparkOS,
  },
  {
    id: "project-blaze",
    romName: "Project Blaze",
    file: "projectblaze.json",
    parse: parseProjectBlaze,
  },
  {
    id: "tequila-os",
    romName: "Tequila OS",
    file: "tequila.json",
    parse: parseTequilaOS,
  },
  // Tier 4 rosters that only exist on the project's own site, read from static
  // server-rendered markup or a documented JSON-LD list.
  {
    id: "carbon-rom",
    romName: "Carbon ROM",
    file: "carbon.html",
    parse: parseCarbonRom,
  },
  {
    id: "cipheros",
    romName: "CipherOS",
    file: "cipheros.html",
    parse: parseCipheros,
  },
  {
    id: "voltageos",
    romName: "VoltageOS",
    file: "voltageos.json",
    parse: parseVoltageOS,
  },
];

export const sources: SourceAdapter[] = [
  ...specialSources,
  ...configs.map((config) => ({
    id: config.id,
    romName: config.romName,
    file: config.file,
    parse: createParser(config),
  })),
];
