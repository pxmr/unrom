import type { RomSupport } from "@/lib/types";

/** The canonical address of one device–ROM pairing. */
export function pairPath(
  vendor: string,
  codename: string,
  romId: string,
): string {
  return `/devices/${vendor}/${codename}/${romId}`;
}

/**
 * A pair earns an indexable page only when it carries a checkable fact beyond
 * the source link: a build date, a lifecycle statement, documented relock or
 * documented hardening. Reference-only pairs stay reachable but canonical to
 * the device page.
 */
export function isIndexablePair(
  rom: Pick<RomSupport, "build" | "lifecycle" | "relock" | "hardened">,
): boolean {
  return Boolean(
    rom.build?.date ||
    rom.lifecycle ||
    rom.relock?.status === "supported" ||
    rom.hardened,
  );
}
