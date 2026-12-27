import { fetchMeta } from "@/lib/data";
import { DEVICE_GROUPS } from "@/lib/device-groups";
import { sitemapResponse } from "@/lib/sitemap";

export async function loader() {
  const meta = await fetchMeta();
  return sitemapResponse(
    [
      "/",
      "/browse",
      "/data",
      "/legal",
      "/methodology",
      "/install",
      "/devices",
      "/rom-compatibility",
      "/choose-device",
      "/brands",
      "/roms",
      "/device-groups",
      "/best-custom-roms",
      "/best-custom-roms-for-privacy",
      "/custom-roms-with-relockable-bootloader",
      "/best-custom-roms-for-old-phones",
      "/best-custom-roms-for-tablets",
      "/compare/lineageos-vs-crdroid",
      "/compare/grapheneos-vs-calyxos",
      "/compare/lineageos-vs-pixel-experience",
      ...DEVICE_GROUPS.map((group) => group.path),
    ],
    meta,
    "pages",
  );
}
