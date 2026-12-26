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

export interface EosDeviceVersion {
  androidVersion: string;
  buildKind: "official" | "unofficial" | "unknown";
}

/**
 * The device page lists its current Android builds as `A16 (community)` or
 * `A15 (official)`. Read the numeric Android version from that label; a label
 * `(official)` or `(unofficial)` is the source's own build-kind statement,
 * while `community` and other labels are not official/unofficial verdicts.
 */
export function eosDeviceVersion(html: string): EosDeviceVersion | null {
  const block = html.match(
    /<dt>\s*Build versions\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i,
  )?.[1];
  if (!block) return null;

  let best: { major: number; kind: EosDeviceVersion["buildKind"] } | null =
    null;
  for (const item of block.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)) {
    const label = installText(item[1]!);
    const match = label.match(/\bA(\d{1,2})\b/i);
    if (!match) continue;
    const major = Number(match[1]);
    if (!Number.isInteger(major)) continue;
    const kind = /\(official\)/i.test(label)
      ? "official"
      : /\(unofficial\)/i.test(label)
        ? "unofficial"
        : "unknown";
    if (!best || major > best.major) best = { major, kind };
  }

  return best
    ? { androidVersion: String(best.major), buildKind: best.kind }
    : null;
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
    versions?: unknown;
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

  const versions = new Map<
    string,
    { androidVersion: string; buildKind: EosDeviceVersion["buildKind"] }
  >();
  for (const entry of Array.isArray(snapshot.versions)
    ? snapshot.versions
    : []) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as {
      codename?: unknown;
      androidVersion?: unknown;
      buildKind?: unknown;
    };
    const codename = typeof item.codename === "string" ? item.codename : null;
    const androidVersion =
      typeof item.androidVersion === "string"
        ? item.androidVersion
        : typeof item.androidVersion === "number"
          ? String(item.androidVersion)
          : null;
    const buildKind =
      item.buildKind === "official" ||
      item.buildKind === "unofficial" ||
      item.buildKind === "unknown"
        ? item.buildKind
        : null;
    if (!codename || !androidVersion || !buildKind) continue;
    versions.set(codename, { androidVersion, buildKind });
  }

  return parseEosHtml(snapshot.page).map((record) => {
    const relockStatement = relock.get(record.codename);
    const unlockStatement = unlock.get(record.codename);
    const version = versions.get(record.codename);
    return normalizedRomDeviceSchema.parse({
      ...record,
      relock: relockStatement ?? record.relock,
      bootloaderUnlock: unlockStatement
        ? {
            ...unlockStatement,
            sourceName: "/e/OS install guide",
          }
        : record.bootloaderUnlock,
      androidVersion: version?.androidVersion ?? record.androidVersion,
      buildKind: version?.buildKind ?? record.buildKind,
    });
  });
}
