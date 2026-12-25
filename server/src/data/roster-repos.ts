/**
 * The upstream GitHub repository that carries a project's device roster.
 * Commit dates from these repositories answer "when was the roster last
 * changed", separate from when unrom last fetched it. Only repository-backed
 * rosters are listed; website-only sources stay null rather than guessing.
 */
export interface RosterRepo {
  repo: string;
  ref?: string;
  path?: string;
}

export const ROSTER_REPOS: Record<string, RosterRepo> = {
  "2by2-project": { repo: "2by2-Project/android_vendor_2by2-ota" },
  afterlifeos: { repo: "AfterlifeOS/device_afterlife_ota" },
  aicp: { repo: "AICP/vendor_jenkins" },
  "aim-rom": { repo: "AIMROM/aimrom.github.io" },
  alphadroid: { repo: "AlphaDroid-devices/official_devices" },
  aosip: { repo: "AOSiP/api" },
  aospextended: { repo: "AospExtended/official_devices" },
  arrowos: { repo: "ArrowOS/arrow_infrastructure_devices" },
  awakenos: { repo: "Project-Awaken/official_devices" },
  axionaosp: { repo: "AxionAOSP/official_devices" },
  "axp-os": { repo: "AXP-OS/axpos-org" },
  baikalos: { repo: "BaikalOS/android_vendor_BaikalOTA" },
  "black-iron-project": { repo: "Black-Iron-Project/OTA" },
  blissroms: { repo: "BlissRoms-Devices/official-devices" },
  candyroms: { repo: "CandyRoms/official_devices" },
  catalystos: { repo: "catalyst-android/OTA" },
  clover: { repo: "The-Clover-Project/TheCloverProject.com" },
  corvusos: { repo: "CorvusRom-Devices/jenkins" },
  crdroid: { repo: "crdroidandroid/android_vendor_crDroidOTA" },
  derpfest: { repo: "DerpFest-AOSP/Updater-Stuff" },
  dotos: { repo: "DotOS/official_devices" },
  droidxui: { repo: "DroidX-UI-Devices/vendor_droidxOTA" },
  etherealos: { repo: "Ethereal-OS/Ethereal-Devices" },
  evolutionx: { repo: "Evolution-X/OTA" },
  "freaky-os": { repo: "FreakyOS/ota_config" },
  genesisos: { repo: "GenesisOS/Website-Data" },
  havocos: { repo: "Havoc-OS/Devices" },
  kenvyra: { repo: "Kenvyra/website" },
  lineageos: {
    repo: "LineageOS/lineage_wiki",
    ref: "main",
    path: "_data/devices",
  },
  lunaris: { repo: "Lunaris-AOSP/OTA" },
  matrixx: { repo: "Matrixx-Devices/official_devices" },
  mistos: { repo: "MistOS-Devices/official_devices" },
  palladiumos: { repo: "Palladium-OS/official_devices" },
  paranoidandroid: { repo: "AOSPA/ota" },
  pixelextended: { repo: "PixelExtended/OTA" },
  pixelexperience: { repo: "PixelExperience/official_devices" },
  pixelos: { repo: "PixelOS-AOSP/official_devices" },
  pixelstar: { repo: "Project-PixelStar/official_devices" },
  pixysos: { repo: "PixysOS/official_devices" },
  "project-blaze": { repo: "ProjectBlaze/official_devices" },
  projectinfinityx: { repo: "ProjectInfinity-X/official_devices" },
  "project-lighthouse": { repo: "lighthouse-os/official_devices" },
  projectpixelage: { repo: "ProjectPixelage/pixelage_ota" },
  "project-sakura": { repo: "ProjectSakura/OTA" },
  reloadedos: { repo: "ReloadedOS/official_devices" },
  risingos: { repo: "RisingOS-Revived/official_devices" },
  slimroms: { repo: "slimroms/slimroms.github.io" },
  somethingos: { repo: "SomethingOS/website_devices" },
  superioros: { repo: "SuperiorOS-Devices/official_devices" },
  "tequila-os": { repo: "tequilaOS/tequila_ota" },
  "the-kraken-project": { repo: "AOSPK/official_devices" },
  voltageos: { repo: "VoltageOS/android_vendor_voltageota" },
  waveos: { repo: "Wave-Project/website-api" },
  witaqua: { repo: "WitAqua/WitAquaOTA" },
  "yaap-aosp": { repo: "yaap/device-info" },
  zeusos: { repo: "Zeus-OS/website_data" },
};

export function rosterCommitFeed(spec: RosterRepo): string {
  const suffix = spec.ref ? `/${spec.ref}` : "";
  const path = spec.path ? `/${spec.path}` : "";
  return `https://github.com/${spec.repo}/commits${suffix}${path}.atom`;
}

export function rosterCommitPage(spec: RosterRepo): string {
  const suffix = spec.ref ? `/${spec.ref}` : "";
  const path = spec.path ? `/${spec.path}` : "";
  return `https://github.com/${spec.repo}/commits${suffix}${path}`;
}

export interface RosterUpdateEntry {
  repo: string;
  url: string;
  updatedAt: string;
  checkedAt: string;
}

export interface RosterUpdatesSnapshot {
  generatedAt: string;
  entries: Record<string, RosterUpdateEntry>;
}
