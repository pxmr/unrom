import { fetchMeta, fetchRoms } from "@/lib/data";
import { sitemapResponse } from "@/lib/sitemap";

export async function loader() {
  const [roms, meta] = await Promise.all([fetchRoms(), fetchMeta()]);
  const indexable = roms.filter((rom) => rom.deviceCount > 0);
  const lastmodByPath = new Map<string, string>();
  for (const rom of indexable) {
    if (rom.build?.newest) {
      lastmodByPath.set(`/roms/${rom.id}`, rom.build.newest);
    }
  }
  return sitemapResponse(
    indexable.map((rom) => `/roms/${rom.id}`),
    meta,
    "roms",
    { lastmodByPath },
  );
}
