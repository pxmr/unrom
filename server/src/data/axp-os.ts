/**
 * AXP.OS publishes a `content/devices/<Brand>/<codename>.md` page per supported
 * device with explicit `verifiedboot_*` fields for its Pro and Slim flavors.
 * These facts were read from the project's GitHub mirror on 2026-12-25;
 * blank flavor fields fall back to the populated flavor.
 *
 * Relock statements are read by the source parser from the same device pages;
 * verified boot has no per-source record field and is curated here.
 */
export interface AxpOsDeviceFact {
  vendor: string;
  codename: string;
  path: string;
  verifiedBoot: {
    status: "supported" | "unsupported";
    value: string;
  };
}

export const AXP_OS_SITE = "https://github.com/AXP-OS/axpos-org/blob/hugo";

export const AXP_OS_VERIFIED_AT = "2026-12-25";

export function axpOsSourceUrl(path: string): string {
  return `${AXP_OS_SITE}/${path}`;
}

export const AXP_OS_DEVICE_FACTS: AxpOsDeviceFact[] = [
  {
    vendor: "fairphone",
    codename: "FP3",
    path: "content/devices/Fairphone/FP3.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "fairphone",
    codename: "FP4",
    path: "content/devices/Fairphone/FP4.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "google",
    codename: "bluejay",
    path: "content/devices/Google/bluejay.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "google",
    codename: "blueline",
    path: "content/devices/Google/blueline.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "google",
    codename: "cheetah",
    path: "content/devices/Google/cheetah.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "google",
    codename: "lynx",
    path: "content/devices/Google/lynx.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "google",
    codename: "oriole",
    path: "content/devices/Google/oriole.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "google",
    codename: "sargo",
    path: "content/devices/Google/sargo.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "google",
    codename: "sunfish",
    path: "content/devices/Google/sunfish.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "lg",
    codename: "h812_usu",
    path: "content/devices/LG/h812_usu.md",
    verifiedBoot: { status: "unsupported", value: "no" },
  },
  {
    vendor: "lg",
    codename: "h815",
    path: "content/devices/LG/h815.md",
    verifiedBoot: { status: "unsupported", value: "no" },
  },
  {
    vendor: "oneplus",
    codename: "cheeseburger",
    path: "content/devices/OnePlus/cheeseburger.md",
    verifiedBoot: {
      status: "unsupported",
      value: "no (v1.0) dropped in A11",
    },
  },
  {
    vendor: "oneplus",
    codename: "dumpling",
    path: "content/devices/OnePlus/dumpling.md",
    verifiedBoot: {
      status: "unsupported",
      value: "no (v1.0) dropped in A11",
    },
  },
  {
    vendor: "oneplus",
    codename: "enchilada",
    path: "content/devices/OnePlus/enchilada.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "oneplus",
    codename: "fajita",
    path: "content/devices/OnePlus/fajita.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "oneplus",
    codename: "guacamole",
    path: "content/devices/OnePlus/guacamole.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "oneplus",
    codename: "hotdog",
    path: "content/devices/OnePlus/hotdog.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "oneplus",
    codename: "hotdogb",
    path: "content/devices/OnePlus/hotdogb.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "oneplus",
    codename: "instantnoodlep",
    path: "content/devices/OnePlus/instantnoodlep.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "oneplus",
    codename: "kebab",
    path: "content/devices/OnePlus/kebab.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
  {
    vendor: "samsung",
    codename: "j5y17lte",
    path: "content/devices/Samsung/j5y17lte.md",
    verifiedBoot: { status: "unsupported", value: "no" },
  },
  {
    vendor: "samsung",
    codename: "klte",
    path: "content/devices/Samsung/klte.md",
    verifiedBoot: { status: "unsupported", value: "no" },
  },
  {
    vendor: "sony",
    codename: "kirin",
    path: "content/devices/Sony/kirin.md",
    verifiedBoot: {
      status: "unsupported",
      value: "no / v1.0 (not supported since A11)",
    },
  },
  {
    vendor: "sony",
    codename: "xz2c",
    path: "content/devices/Sony/xz2c.md",
    verifiedBoot: { status: "supported", value: "v2.0" },
  },
];
