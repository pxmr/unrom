import { fetchAllOptions, fetchMeta } from "@/lib/data";
import { isIndexablePair, pairPath } from "@/lib/pairs";
import { sitemapResponse } from "@/lib/sitemap";

export async function loader() {
  const [options, meta] = await Promise.all([fetchAllOptions(), fetchMeta()]);
  const indexable = options.filter(isIndexablePair);
  const lastmodByPath = new Map<string, string>();
  for (const option of indexable) {
    if (option.build?.date) {
      lastmodByPath.set(
        pairPath(option.vendor, option.codename, option.romId),
        option.build.date,
      );
    }
  }
  return sitemapResponse(
    indexable.map((option) =>
      pairPath(option.vendor, option.codename, option.romId),
    ),
    meta,
    "pairs",
    { lastmodByPath },
  );
}
