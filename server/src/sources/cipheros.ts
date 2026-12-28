import { buildRecord, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "cipheros";
const ROM_NAME = "CipherOS";
const REFERENCE_ORIGIN = "https://cipheros.org.in";
const DEVICE_PATH = /^\/devices\/([^/]+)$/;

function parseReferenceUrl(value: string): { codename: string } | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (
    url.origin !== REFERENCE_ORIGIN ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    return null;
  }
  const match = DEVICE_PATH.exec(url.pathname);
  if (!match) return null;
  let codename: string;
  try {
    codename = decodeURIComponent(match[1]!);
  } catch {
    return null;
  }
  if (
    !codename ||
    codename === "." ||
    codename === ".." ||
    /[\/\\\u0000-\u001f\u007f]/.test(codename)
  ) {
    return null;
  }
  return { codename };
}

interface ListItem {
  "@type"?: unknown;
  name?: unknown;
  url?: unknown;
}

interface BuildMetadata {
  buildDate: string | null;
  androidVersion: string | null;
}

const MONTHS: Record<string, string> = {
  Jan: "01",
  Feb: "02",
  Mar: "03",
  Apr: "04",
  May: "05",
  Jun: "06",
  Jul: "07",
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};

function parseBuildDate(value: unknown): string | null {
  const match = str(value)?.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  const month = match ? MONTHS[match[1]!] : undefined;
  if (!match || !month) return null;
  return `${match[3]}-${month}-${match[2]!.padStart(2, "0")}`;
}

function parseAndroidVersion(value: unknown): string | null {
  const raw = str(value)?.trim();
  return raw && /^\d{1,2}L?$/i.test(raw) ? raw : null;
}

function jsonArray(text: string, start: number): unknown[] | null {
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (char === "[") {
      depth++;
    } else if (char === "]") {
      depth--;
      if (depth === 0) {
        try {
          const parsed: unknown = JSON.parse(text.slice(start, index + 1));
          return Array.isArray(parsed) ? parsed : null;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * The Next.js flight payload embeds the device builds, including each build's
 * explicit date and Android version. Decode the escaped chunks and read the
 * `devices` array out of the payload.
 */
function buildMetadata(raw: string): Map<string, BuildMetadata> {
  const chunks: string[] = [];
  for (const match of raw.matchAll(
    /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g,
  )) {
    try {
      const decoded: unknown = JSON.parse(match[1]!);
      if (typeof decoded === "string") chunks.push(decoded);
    } catch {
      // An unrelated/malformed chunk does not invalidate the JSON-LD roster.
    }
  }
  const payload = chunks.join("");
  const metadata = new Map<string, BuildMetadata>();
  let cursor = 0;
  while (true) {
    const key = payload.indexOf('"devices":[', cursor);
    if (key === -1) break;
    const start = payload.indexOf("[", key);
    const devices = jsonArray(payload, start);
    if (!devices) {
      cursor = start + 1;
      continue;
    }
    for (const value of devices) {
      if (!value || typeof value !== "object") continue;
      const device = value as {
        codename?: unknown;
        builds?: unknown;
      };
      const codename = str(device.codename);
      if (!codename) continue;
      const builds = Array.isArray(device.builds) ? device.builds : [];
      let best: BuildMetadata | null = null;
      for (const item of builds) {
        if (!item || typeof item !== "object") continue;
        const build = item as { date?: unknown; version?: unknown };
        const date = parseBuildDate(build.date);
        const version = build.version;
        const android =
          version && typeof version === "object"
            ? parseAndroidVersion((version as { android?: unknown }).android)
            : null;
        if (!date && !android) continue;
        const candidate = { buildDate: date, androidVersion: android };
        if (!best || (date && (!best.buildDate || date > best.buildDate))) {
          best = candidate;
        }
      }
      if (best) metadata.set(codename.toLowerCase(), best);
    }
    cursor = start + JSON.stringify(devices).length;
  }
  return metadata;
}

interface ItemList {
  "@type"?: unknown;
  itemListElement?: unknown;
}

function itemList(block: unknown): ListItem[] | null {
  const candidates = Array.isArray(block) ? block : [block];
  for (const candidate of candidates) {
    if (typeof candidate !== "object" || candidate === null) continue;
    const list = candidate as ItemList;
    if (list["@type"] !== "ItemList") continue;
    if (!Array.isArray(list.itemListElement)) continue;
    return list.itemListElement as ListItem[];
  }
  return null;
}

/**
 * The devices page carries its roster as schema.org `ItemList` markup for
 * crawlers: one entry per device with its name and page URL. The page URL ends
 * in the codename, which the display name repeats in parentheses.
 */
export function parseCipheros(raw: string): NormalizedRomDevice[] {
  const metadata = buildMetadata(raw);
  const scripts = raw.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  );

  for (const script of scripts) {
    let data: unknown;
    try {
      data = JSON.parse(script[1]!);
    } catch {
      continue;
    }

    const items = itemList(data);
    if (!items) continue;

    const records: NormalizedRomDevice[] = [];
    const seen = new Set<string>();

    for (const item of items) {
      if (typeof item.name !== "string" || typeof item.url !== "string")
        continue;
      const reference = parseReferenceUrl(item.url);
      if (!reference) continue;
      const { codename } = reference;
      if (seen.has(codename)) continue;
      seen.add(codename);

      const suffix = ` (${codename})`;
      const name = item.name.endsWith(suffix)
        ? item.name.slice(0, -suffix.length)
        : item.name;

      const meta = metadata.get(codename.toLowerCase());
      records.push(
        buildRecord({
          romId: ROM_ID,
          romName: ROM_NAME,
          codename,
          name,
          referenceUrl: item.url,
          buildDate: meta?.buildDate ?? null,
          androidVersion: meta?.androidVersion ?? null,
        }),
      );
    }

    return records;
  }

  return [];
}
