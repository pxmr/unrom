import type {
  BootloaderPolicy,
  BootloaderPolicyScope,
  BootloaderPolicyStatus,
} from "@unrom/contract";

import { vendorName } from "./identity.ts";

interface PolicySeed {
  vendor: string;
  status: BootloaderPolicyStatus;
  scope: BootloaderPolicyScope;
  summary: string;
  conditions: string[];
  sourceUrl: string;
  verifiedAt: string;
}

// Vendor-level policies only. A row says what the vendor publishes, not what a
// particular carrier, region, variant or firmware build allows.
const POLICY_SEEDS: PolicySeed[] = [
  {
    vendor: "fairphone",
    status: "supported",
    scope: "all",
    summary:
      "Fairphone publishes an official unlock process for every model except the Fairphone 2.",
    conditions: [
      "All models except the Fairphone 2.",
      "The phone must be online when OEM unlocking is enabled.",
    ],
    sourceUrl:
      "https://support.fairphone.com/hc/en-us/articles/10492476238865-How-to-unlock-or-lock-your-Fairphone-s-bootloader",
    verifiedAt: "2026-11-14",
  },
  {
    vendor: "google",
    status: "conditional",
    scope: "most",
    summary:
      "Pixel devices use the standard Android OEM-unlocking process; carrier-locked models can behave differently.",
    conditions: [
      "OEM unlocking must be available in Developer options.",
      "Carrier-locked models can differ from devices bought directly from Google.",
    ],
    sourceUrl: "https://support.google.com/pixelphone/answer/6172890",
    verifiedAt: "2026-11-14",
  },
  {
    vendor: "htc",
    status: "conditional",
    scope: "some",
    summary:
      "HTCdev offers the official bootloader unlock process for supported HTC devices; some models and carrier variants are not eligible.",
    conditions: [
      "Check the HTCdev supported-device list for the exact model.",
      "Unlocking through HTCdev may affect warranty; follow the site's terms.",
    ],
    sourceUrl: "https://www.htcdev.com/bootloader",
    verifiedAt: "2026-12-25",
  },
  {
    vendor: "huawei",
    status: "unsupported",
    scope: "all",
    summary:
      "Huawei terminated its bootloader unlock code service on 25 July 2018 and no longer offers unlock codes for its devices.",
    conditions: [
      "Huawei states the unlock code application service ended on 25 July 2018.",
      "Huawei announced the change on its EMUI site in May 2018.",
      "Huawei says it no longer has the tools to generate an unlock code.",
    ],
    sourceUrl:
      "https://consumer.huawei.com/en/community/details/Bootloader-unlock-code/topicId_149630",
    verifiedAt: "2026-12-26",
  },
  {
    vendor: "motorola",
    status: "conditional",
    scope: "most",
    summary:
      "Motorola's Bootloader Unlock program covers most recent devices, with carrier exclusions.",
    conditions: [
      "Use Motorola's Device ID check to confirm eligibility.",
      "Carrier-exclusive models such as Verizon, AT&T and Tracfone can be excluded.",
    ],
    sourceUrl:
      "https://en-us.support.motorola.com/app/answers/detail/a_id/87215",
    verifiedAt: "2026-11-14",
  },
  {
    vendor: "nothing",
    status: "unknown",
    scope: "unknown",
    summary:
      "Nothing publishes no bootloader-unlock policy: no procedure, code or per-device list. Its warranty policy excludes a rooted handset.",
    conditions: [
      "No vendor unlock page, code or programme is published.",
      "The warranty policy excludes a rooted handset.",
      "Warranty terms were checked for India; other regions publish their own.",
    ],
    sourceUrl: "https://in.nothing.tech/pages/warranty-policy",
    verifiedAt: "2026-11-14",
  },
  {
    vendor: "oneplus",
    status: "conditional",
    scope: "most",
    summary:
      "OnePlus supports official unlocking on most global devices, but carrier and regional variants can require a token or a separate programme.",
    conditions: [
      "Global models normally use the standard fastboot process.",
      "T-Mobile models require an unlock token; some China models use a separate programme.",
    ],
    sourceUrl: "https://oneplus.com/us/unlock_token",
    verifiedAt: "2026-11-14",
  },
  {
    vendor: "oppo",
    status: "conditional",
    scope: "some",
    summary:
      "OPPO runs an official Deep Testing programme that allows bootloader unlocking on selected models sold in mainland China; other models and regions are not covered.",
    conditions: [
      "Only the models listed in OPPO's Deep Testing announcement are supported.",
      "The phone must have launched at least 3 months earlier, have no application in the previous 60 days, be within the quota, be a non-enterprise and non-operator model, and be sold in mainland China.",
      "Unlocking requires the Deep Testing APK, an OPPO account and an approved application, and wipes user data.",
      "The announcement was last updated in November 2021; later ColorOS versions may not be supported.",
    ],
    sourceUrl: "https://www.oppo.cn/shop/thread-402624020-1",
    verifiedAt: "2026-12-26",
  },
  {
    vendor: "realme",
    status: "conditional",
    scope: "some",
    summary:
      "realme publishes bootloader unlock tutorials and Deep Testing tools for selected models in its Community; availability varies by model and region.",
    conditions: [
      "Only models with a published unlock tool and tutorial in realme's Community collection are covered.",
      "Unlocking uses the device-specific Deep Testing APK and an application inside the app rather than a general fastboot command.",
      "Newer models receive separate tutorial posts; check the Community for the model.",
    ],
    sourceUrl: "https://c.realme.com/in/post-details/1248075024070344704",
    verifiedAt: "2026-12-26",
  },
  {
    vendor: "sony",
    status: "conditional",
    scope: "some",
    summary:
      "Sony operates an official unlock service for Xperia devices; carrier and regional variants can be ineligible.",
    conditions: [
      "Only Xperia models are covered.",
      "Check the service menu for “Bootloader unlock allowed”; carrier and Japanese variants can differ.",
    ],
    sourceUrl:
      "https://developer.sony.com/open-source/aosp-on-xperia-open-devices/get-started/unlock-bootloader",
    verifiedAt: "2026-11-14",
  },
  {
    vendor: "xiaomi",
    status: "conditional",
    scope: "most",
    summary:
      "Xiaomi operates an official Mi Unlock process with account, region and waiting-period requirements.",
    conditions: [
      "A Mi account and network/SIM setup are required.",
      "Waiting periods and annual device quotas apply.",
      "Regional policy can differ.",
    ],
    sourceUrl: "https://mi.com/global/support/faq/details/KA-07238",
    verifiedAt: "2026-11-14",
  },
];

export const BOOTLOADER_POLICIES: readonly BootloaderPolicy[] =
  POLICY_SEEDS.map((seed) => ({
    ...seed,
    vendorName: vendorName(seed.vendor),
  })).sort((a, b) => a.vendorName.localeCompare(b.vendorName));

const POLICY_BY_VENDOR = new Map(
  BOOTLOADER_POLICIES.map((policy) => [policy.vendor, policy]),
);

export function listBootloaderPolicies(): BootloaderPolicy[] {
  return [...BOOTLOADER_POLICIES];
}

export function getBootloaderPolicy(vendor: string): BootloaderPolicy | null {
  return POLICY_BY_VENDOR.get(vendor.toLowerCase()) ?? null;
}
