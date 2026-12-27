/**
 * A directory page is a letter or brand listing. One ROM-covered row is a
 * duplicate of that device page; two or more make the page a useful list.
 */
export const MIN_DIRECTORY_ROMS = 2;

export function isUsefulDirectoryPage(withRoms: number): boolean {
  return withRoms >= MIN_DIRECTORY_ROMS;
}

/**
 * Zero-ROM device pages are noindex by default. An explicit allowlist gives
 * the owner a gated way to index individual pages later, without changing the
 * default rule. Keep this empty unless that content decision is made.
 */
export const INDEXABLE_ZERO_ROM_DEVICES = new Set<string>();

export function deviceIndexKey(vendor: string, codename: string): string {
  return `${vendor}/${codename}`;
}

export function isIndexableDevice(device: {
  vendor: string;
  codename: string;
  roms: readonly unknown[];
}): boolean {
  return (
    device.roms.length > 0 ||
    INDEXABLE_ZERO_ROM_DEVICES.has(
      deviceIndexKey(device.vendor, device.codename),
    )
  );
}
