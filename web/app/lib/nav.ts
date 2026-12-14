import { LayoutGrid, Search } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { SupportedDeviceIcon } from "@/components/SupportedDeviceIcon";
import {
  DIRECTORY_PAGE_SIZE,
  fetchQualityPairs,
  fetchBrands,
  fetchDevicesPage,
  fetchSummary,
} from "@/lib/data";

export type NavKind = "find" | "choose" | "browse";

export interface NavItem {
  to: string;
  label: string;
  kind: NavKind;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/devices", label: "Find your device", kind: "find" },
  { to: "/choose-device", label: "Most supported devices", kind: "choose" },
  { to: "/browse", label: "Browse", kind: "browse" },
];

/**
 * The glyph beside each top-level item, in the header and the mobile sheet
 * alike. The search is the magnifier; the ranking is the phones whose projects
 * document support for custom ROMs, so it gets a phone with a check; Browse is
 * the shelf of indexes, so it takes the grid the "All devices" card wears.
 */
type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

export const NAV_ICONS: Partial<Record<NavKind, NavIcon>> = {
  find: Search,
  choose: SupportedDeviceIcon,
  browse: LayoutGrid,
};

/**
 * The ROMs pinned in the menu, in order: the featured chip first, then the
 * shortcut list. Chosen, not sorted by device count; labels are the catalogue
 * names for these ids. The menu is static, so a project that is renamed or
 * discontinued is corrected here, not hidden by a fetch.
 */
export const MENU_ROMS = [
  {
    id: "grapheneos",
    name: "GrapheneOS",
    description: "Hardened Android",
  },
  {
    id: "calyxos",
    name: "CalyxOS",
    description: "Privacy-focused Android",
  },
  { id: "iode", name: "iodéOS", description: "Privacy-focused Android" },
  { id: "eos", name: "/e/OS", description: "De-Googled Android" },
  { id: "lineageos", name: "LineageOS", description: "Community Android" },
] as const;

// Warm the destination's data on intent. The router's own page-data prefetch
// does not run client loaders, so this is what makes the click instant.
export const NAV_PRELOADS: Record<string, () => Promise<unknown>> = {
  "/devices": () =>
    Promise.all([
      fetchSummary(),
      fetchBrands(),
      fetchDevicesPage({
        sort: "roms",
        limit: DIRECTORY_PAGE_SIZE,
        offset: 0,
      }),
    ]),
  // Match the route's fetch so intent-prefetch warms the same cache entry.
  "/choose-device": () => fetchQualityPairs(),
};
