import { buildRecord } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "halogen-os";
const ROM_NAME = "Halogen OS";
const ORIGIN = "https://halogenos.org";

function decode(value: string): string {
  return value
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .trim();
}

/**
 * `halogenos.org/devices` renders one card per device with current builds:
 * `<a href="/devices/<codename>">`, the model name, the codename and the
 * newest build date. The page is generated at build time, so the HTML already
 * contains the roster instead of an empty client-rendered shell.
 */
export function parseHalogenOS(raw: string): NormalizedRomDevice[] {
  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const card of raw.matchAll(
    /<li><a href="(\/devices\/[^"/]+)"[\s\S]*?<\/a><\/li>/g,
  )) {
    const href = card[1]!;
    const body = card[0];
    const routeCodename = decodeURIComponent(
      href.slice(href.lastIndexOf("/") + 1),
    );

    const heading = body.match(
      /<span class="block text-[^"]*">([^<]+)<\/span>\s*<span[^>]*>([^<]+)<\/span>/,
    );
    const newest = body.match(
      /Newest build<\/dt>\s*<dd[^>]*>(\d{4}-\d{2}-\d{2})<\/dd>/,
    );
    if (!heading || !newest) continue;

    const name = decode(heading[1]!);
    const codename = decode(heading[2]!) || routeCodename;
    if (!name || !codename) continue;
    const key = codename.toLowerCase();
    if (seen.has(key)) continue;

    seen.add(key);
    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name,
        referenceUrl: `${ORIGIN}/devices/${encodeURIComponent(routeCodename)}`,
        buildDate: newest[1]!,
      }),
    );
  }

  return records;
}
