import { buildRecord } from "./adapter.ts";
import { normalizedRomDeviceSchema } from "../normalized.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "eos";
const ROM_NAME = "/e/OS";
const DEVICES_URL = "https://doc.e.foundation/devices";

/**
 * The frozen /e/OS branch snapshots (`eos-v1-s/a14/a15/a16/v1-t.yml`) are
 * kept as raw provenance only: their repository is no longer readable and the
 * files carry no date, so a codename they mention is not a publishable support
 * claim. The parser returns no records so nothing from them reaches the built
 * dataset; the raw files stay in `data/`.
 */
export function parseFrozenEos(_raw: string): NormalizedRomDevice[] {
  return [];
}

function absoluteDeviceUrl(href: string): string | null {
  try {
    const url = new URL(href, "https://doc.e.foundation/devices/");
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function decode(value: string): string {
  return value
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .trim();
}

/**
 * The official devices page renders one table row per device: the brand cell,
 * the model link, and the codename chip. It is the current roster; the frozen
 * CI snapshots remain because that repo is no longer publicly readable.
 */
export function parseEosHtml(raw: string): NormalizedRomDevice[] {
  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const row of raw.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const body = row[1];
    const chip = body.match(/<span class=["']?chip["']?>([^<]+)<\/span>/);
    if (!chip) continue;

    const codename = decode(chip[1]);
    if (!codename || seen.has(codename)) continue;

    const brandCell = body.match(
      /<td class=["']?brand["']?[^>]*>([\s\S]*?)<\/td>/,
    );
    // The row links its own device page. Use that link rather than building it
    // from the codename: a device can leave the roster and keep a live page, or
    // stay listed with a page that is gone, and only the published link says
    // which. The template is the fallback for a row that omits the anchor.
    const nameCell = body.match(
      /<td[^>]*data-label=["']?Name["']?[^>]*>[\s\S]*?<a([^>]*)>([^<]+)<\/a>/,
    );
    const hrefAttr = nameCell?.[1].match(/href=["']?([^"'\s>]+)/i)?.[1];
    const href = hrefAttr ? absoluteDeviceUrl(hrefAttr) : null;

    // The live roster marks retired-but-still-listed devices with a note chip
    // that links to the legacy explanation. Keep the source's own label; a
    // different note chip is not guessed into a lifecycle status.
    const note = body.match(
      /<span[^>]*class=["']?chip chip--note[^>]*>\s*<a[^>]*href=["']?[^"'\s>]+[^>]*>([\s\S]*?)<\/a>\s*<\/span>/,
    );
    const noteLabel = note ? decode(note[1]).replace(/\s+/g, " ").trim() : null;
    const lifecycle =
      noteLabel && /legacy\s*[—-]\s*unsupported/i.test(noteLabel)
        ? {
            status: "unsupported" as const,
            summary: noteLabel,
            sourceUrl: DEVICES_URL,
          }
        : null;

    seen.add(codename);
    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        name: nameCell ? decode(nameCell[2]) : null,
        brand: brandCell ? decode(brandCell[1]) : null,
        referenceUrl: href ?? `https://doc.e.foundation/devices/${codename}`,
        referenceKind: href ? "observed" : "derived",
        lifecycle,
      }),
    );
  }

  return records;
}

export interface EosInstallUnlock {
  status: "supported" | "conditional" | "unsupported" | "unknown";
  summary: string;
  sourceUrl: string;
  guideUrl: string | null;
}

function installText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&rsquo;|&#39;/g, "'")
    .replace(/&ldquo;|&rdquo;|&quot;|&#34;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;|&mdash;/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The per-device install guide has its own "Unlocking the bootloader" section
 * (or equivalent steps) with device-specific instructions, warnings and
 * commands. Read only what the guide explicitly says: a missing section stays
 * null, and a caveat such as ASUS's disabled unlock service or LG's ended
 * official support is conditional, not supported.
 */
export function eosInstallUnlock(
  html: string,
  sourceUrl: string,
): EosInstallUnlock | null {
  const text = installText(html);
  const statement = (
    status: EosInstallUnlock["status"],
    summary: string,
  ): EosInstallUnlock => ({
    status,
    summary,
    sourceUrl,
    guideUrl: null,
  });

  if (/ASUS bootloader unlock App service are not functional/i.test(text)) {
    return statement(
      "conditional",
      "/e/OS install guide warns the ASUS bootloader unlock app service is not functional and the instructions may not work.",
    );
  }
  if (
    /LG has stopped officially supporting the unlocking of its bootloader/i.test(
      text,
    )
  ) {
    return statement(
      "conditional",
      "/e/OS install guide notes LG has stopped officially supporting bootloader unlocking.",
    );
  }
  if (
    /An official method of unlocking the bootloader is not available/i.test(
      text,
    )
  ) {
    return statement(
      "conditional",
      "/e/OS install guide states an official bootloader unlock method is not available, though unofficial methods may exist.",
    );
  }
  if (/Bootloader unlock allowed:\s*Yes/i.test(text)) {
    return statement(
      "conditional",
      "/e/OS install guide requires Bootloader unlock allowed: Yes in the service menu.",
    );
  }
  if (
    /fastboot\s+oem\s+get_unlock_data/i.test(text) ||
    /Motorola Support to unlock your bootloader/i.test(text)
  ) {
    return statement(
      "conditional",
      "/e/OS install guide directs to Motorola's bootloader unlock process; some models have a waiting period or are not supported.",
    );
  }
  if (
    /\bfastboot\s+(?:flashing unlock(?:_critical)?|oem unlock(?:-go)?(?:\s+[^\s<]+)?|flash unlock\s+\S+|oem nubia_unlock\s+\S+)/i.test(
      text,
    ) ||
    /confirm you want to unlock bootloader|warning in "Download mode" to unlock the bootloader|following instructions will unlock the bootloader/i.test(
      text,
    )
  ) {
    return statement(
      "supported",
      "/e/OS install guide provides bootloader unlock instructions for this device.",
    );
  }
  if (/Mi Unlock app|bootloader should be unlocked/i.test(text)) {
    return statement(
      "supported",
      "/e/OS install guide provides the Mi Unlock procedure for this device.",
    );
  }
  if (/Unlock your bootloader by following/i.test(text)) {
    return statement(
      "supported",
      "/e/OS install guide says to unlock the bootloader by following an external guide.",
    );
  }
  return null;
}

interface RelockEntry {
  codename?: unknown;
  status?: unknown;
  summary?: unknown;
  sourceUrl?: unknown;
  verifiedAt?: unknown;
}

interface UnlockEntry {
  codename?: unknown;
  status?: unknown;
  summary?: unknown;
  sourceUrl?: unknown;
  guideUrl?: unknown;
}

/**
 * The fetcher stores the devices index plus the relock and unlock statements
 * each device's pages make. An older snapshot is a bare HTML page with no
 * statements.
 */
export function parseEos(raw: string): NormalizedRomDevice[] {
  const data: unknown = JSON.parse(raw);
  const snapshot = (data ?? {}) as {
    page?: unknown;
    relock?: unknown;
    unlock?: unknown;
  };
  if (typeof snapshot.page !== "string") return [];

  const relock = new Map<
    string,
    {
      status: "supported" | "unsupported" | "unknown";
      summary: string;
      sourceUrl: string;
      verifiedAt: string;
    }
  >();
  for (const entry of Array.isArray(snapshot.relock) ? snapshot.relock : []) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as RelockEntry;
    const codename = typeof item.codename === "string" ? item.codename : null;
    const status =
      item.status === "supported" ||
      item.status === "unsupported" ||
      item.status === "unknown"
        ? item.status
        : null;
    if (
      !codename ||
      !status ||
      typeof item.summary !== "string" ||
      typeof item.sourceUrl !== "string" ||
      typeof item.verifiedAt !== "string"
    ) {
      continue;
    }
    relock.set(codename, {
      status,
      summary: item.summary,
      sourceUrl: item.sourceUrl,
      verifiedAt: item.verifiedAt,
    });
  }

  const unlock = new Map<
    string,
    {
      status: "supported" | "conditional" | "unsupported" | "unknown";
      summary: string;
      sourceUrl: string;
      guideUrl: string | null;
    }
  >();
  for (const entry of Array.isArray(snapshot.unlock) ? snapshot.unlock : []) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as UnlockEntry;
    const codename = typeof item.codename === "string" ? item.codename : null;
    const status =
      item.status === "supported" ||
      item.status === "conditional" ||
      item.status === "unsupported" ||
      item.status === "unknown"
        ? item.status
        : null;
    if (
      !codename ||
      !status ||
      typeof item.summary !== "string" ||
      typeof item.sourceUrl !== "string"
    ) {
      continue;
    }
    unlock.set(codename, {
      status,
      summary: item.summary,
      sourceUrl: item.sourceUrl,
      guideUrl: typeof item.guideUrl === "string" ? item.guideUrl : null,
    });
  }

  return parseEosHtml(snapshot.page).map((record) => {
    const relockStatement = relock.get(record.codename);
    const unlockStatement = unlock.get(record.codename);
    return normalizedRomDeviceSchema.parse({
      ...record,
      relock: relockStatement ?? record.relock,
      bootloaderUnlock: unlockStatement
        ? {
            ...unlockStatement,
            sourceName: "/e/OS install guide",
          }
        : record.bootloaderUnlock,
    });
  });
}
