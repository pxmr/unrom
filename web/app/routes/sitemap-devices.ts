import { fetchAllDevices, fetchAllOptions, fetchMeta } from "@/lib/data";
import { isIndexableDevice } from "@/lib/indexing";
import { sitemapResponse } from "@/lib/sitemap";

export async function loader() {
  const [devices, options, meta] = await Promise.all([
    fetchAllDevices(),
    fetchAllOptions(),
    fetchMeta(),
  ]);

  const newestByDevice = new Map<string, string>();
  for (const option of options) {
    const date = option.build?.date;
    if (!date) continue;
    const key = `${option.vendor}/${option.codename}`;
    const current = newestByDevice.get(key);
    if (!current || date > current) newestByDevice.set(key, date);
  }

  const indexable = devices.filter(isIndexableDevice);
  const lastmodByPath = new Map<string, string>();
  for (const device of indexable) {
    const path = `/devices/${device.vendor}/${device.codename}`;
    const date = newestByDevice.get(`${device.vendor}/${device.codename}`);
    if (date) lastmodByPath.set(path, date);
  }

  return sitemapResponse(
    indexable.map((device) => `/devices/${device.vendor}/${device.codename}`),
    meta,
    "devices",
    { lastmodByPath },
  );
}
