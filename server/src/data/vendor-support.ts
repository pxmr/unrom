/**
 * Vendor support end dates, matched from the committed endoflife.date snapshot
 * (`server/vendor-support.json`) to the devices the dataset knows.
 *
 * The match is deliberately conservative. It needs an exact model-name match
 * after removing the vendor's own brand prefix, a vendor-owned source link, and
 * agreement between every entry that names the model. A model our catalogue
 * spells differently, or a date the aggregator took from a non-vendor page, is
 * left unknown rather than published as a guess.
 */

export interface VendorSupportEntry {
  label: string;
  eol: string;
  link: string | null;
}

export interface VendorSupportSnapshot {
  fetchedAt: string;
  source: string;
  products: Record<string, VendorSupportEntry[]>;
}

export interface VendorSupport {
  /** The vendor's stated end of support, `YYYY-MM-DD`. */
  endsAt: string;
  /** The vendor page the date can be checked against. */
  sourceUrl: string;
  /** When the snapshot was fetched. */
  checkedAt: string;
}

const BRAND_PREFIX: Record<string, RegExp> = {
  google: /^(?:google|pixel)\s+/,
  oneplus: /^oneplus\s+/,
  fairphone: /^fairphone\s+/,
  motorola: /^(?:motorola|moto)\s+/,
  samsung: /^(?:samsung|galaxy)\s+/,
  nokia: /^nokia\s+/,
};

const VENDOR_DOMAINS: Record<string, string[]> = {
  google: ["google.com"],
  oneplus: ["oneplus.com", "oneplus.in", "oneplus.com.cn"],
  fairphone: ["fairphone.com"],
  motorola: ["motorola.com"],
  samsung: ["samsung.com", "samsungmobile.com"],
  nokia: ["nokia.com"],
};

const STOP_WORDS = new Set(["the", "gen", "generation", "phone"]);

/**
 * Catalogue names that add a variant qualifier in parentheses while naming the
 * same model the vendor support entry covers. Only exact, reviewed aliases are
 * listed; an unknown spelling still falls back to no date.
 */
export const VENDOR_SUPPORT_ALIASES: Record<string, Record<string, string>> = {
  nokia: {
    "9": "9 pureview",
  },
  samsung: {
    "s10 snapdragon": "s10",
    "s10+ snapdragon": "s10+",
    "s10e snapdragon": "s10e",
    "s20 4g 5g": "s20",
    "s20+ 4g 5g": "s20+",
    "s20 fe exynos": "s20 fe",
    "s20 fe 5g snapdragon": "s20 fe 5g",
    "s5 international 3g": "s5",
    "tab s5e lte": "tab s5e",
    "tab s5e wi fi": "tab s5e",
    "tab s7 lte": "tab s7",
    "tab s7 wi fi": "tab s7",
    "tab s7+ lte 5g": "tab s7+",
    "tab s7+ wi fi": "tab s7+",
  },
};

/**
 * The catalogue and endoflife.date spell the same model differently. Remove the
 * vendor prefix and words that carry no model identity; keep `5g`, because a
 * 5G and a non-5G model can have different end dates.
 */
function normalize(value: string, vendor: string): string {
  let text = value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[’']/g, "")
    .replace(/[()]/g, " ")
    .replace(/[^a-z0-9+]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

  text = text.replace(/^the\s+/, "");
  text = text.replace(BRAND_PREFIX[vendor] ?? /^\s+/, "");
  return text
    .split(" ")
    .filter((token) => token !== "" && !STOP_WORDS.has(token))
    .join(" ");
}

export function isVendorSupportLink(
  vendor: string,
  link: string | null,
): link is string {
  if (!link) return false;
  try {
    const host = new URL(link).hostname.toLowerCase();
    return (VENDOR_DOMAINS[vendor] ?? []).some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    );
  } catch {
    return false;
  }
}

export function normalizeVendorSupportName(
  value: string,
  vendor: string,
): string {
  return normalize(value, vendor);
}

export function vendorSupportLookupKey(value: string, vendor: string): string {
  const normalized = normalize(value, vendor);
  return VENDOR_SUPPORT_ALIASES[vendor]?.[normalized] ?? normalized;
}

/** The vendors whose snapshots the refresh expects to see. */
export const VENDOR_SUPPORT_VENDORS = [
  "google",
  "oneplus",
  "fairphone",
  "motorola",
  "samsung",
  "nokia",
] as const;

export interface VendorSupportAudit {
  /** Whole days since the snapshot was fetched; null when the date is invalid. */
  ageDays: number | null;
  /** Everything wrong with the snapshot, in report order. */
  problems: string[];
}

/**
 * Freshness and shape of the committed snapshot. A support end date is only
 * useful while the page it came from is current, and a product that silently
 * disappears from the fetch is a parser break, not a vendor decision.
 */
export function auditVendorSupport(
  snapshot: VendorSupportSnapshot,
  now: Date,
  maxAgeDays: number,
): VendorSupportAudit {
  const problems: string[] = [];
  const fetchedAt = Date.parse(snapshot.fetchedAt);
  let ageDays: number | null = null;

  if (Number.isNaN(fetchedAt)) {
    problems.push("snapshot has no valid fetchedAt");
  } else {
    ageDays = Math.floor((now.getTime() - fetchedAt) / 86_400_000);
    if (ageDays > maxAgeDays) {
      problems.push(
        `snapshot is ${ageDays} days old (last fetch ${snapshot.fetchedAt}); allowed ${maxAgeDays}`,
      );
    }
  }

  if (
    !snapshot.products ||
    typeof snapshot.products !== "object" ||
    Array.isArray(snapshot.products)
  ) {
    problems.push("snapshot has no products object");
    return { ageDays, problems };
  }

  for (const vendor of VENDOR_SUPPORT_VENDORS) {
    const entries = snapshot.products[vendor];
    if (!Array.isArray(entries) || entries.length === 0) {
      problems.push(`${vendor}: no entries`);
      continue;
    }
    const malformed = entries.filter(
      (entry) =>
        typeof entry?.label !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(entry?.eol ?? ""),
    );
    if (malformed.length > 0) {
      problems.push(`${vendor}: ${malformed.length} malformed entr(ies)`);
    }
  }

  return { ageDays, problems };
}

interface VendorSupportMatch {
  support: VendorSupport;
  labelKey: string;
}

function matchVendorSupportEntry(
  snapshot: VendorSupportSnapshot,
  vendor: string,
  name: string | null,
): VendorSupportMatch | null {
  if (!name) return null;
  // A name in a non-Latin script is stripped to its digits by the normalizer,
  // which would match the wrong model. Leave it unrecorded.
  if (/[^\u0000-\u007f]/.test(name)) return null;

  const entries = snapshot.products[vendor];
  if (!entries) return null;

  const byLabel = new Map<string, VendorSupportEntry[]>();
  for (const entry of entries) {
    const key = normalize(entry.label, vendor);
    const list = byLabel.get(key);
    if (list) list.push(entry);
    else byLabel.set(key, [entry]);
  }

  const key = vendorSupportLookupKey(name, vendor);
  const labelKey = byLabel.has(key)
    ? key
    : key.endsWith(" 5g") && byLabel.has(key.slice(0, -3))
      ? key.slice(0, -3)
      : null;
  const candidates = labelKey ? byLabel.get(labelKey) : undefined;
  if (!candidates || !labelKey) return null;

  // Only a vendor page is evidence that the vendor stated the date.
  const cited = candidates.filter((entry) =>
    isVendorSupportLink(vendor, entry.link),
  );
  if (cited.length === 0) return null;

  const dates = new Set(cited.map((entry) => entry.eol));
  if (dates.size !== 1) return null;

  return {
    labelKey,
    support: {
      endsAt: cited[0]!.eol,
      sourceUrl: cited[0]!.link!,
      checkedAt: snapshot.fetchedAt.slice(0, 10),
    },
  };
}

/**
 * The matched entry, or null when the name does not match exactly, no entry
 * cites the vendor, or two entries disagree about the date.
 */
export function matchVendorSupport(
  snapshot: VendorSupportSnapshot,
  vendor: string,
  name: string | null,
): VendorSupport | null {
  return matchVendorSupportEntry(snapshot, vendor, name)?.support ?? null;
}

/**
 * A device can carry several reported model names for one codename (regional
 * rebrands or a combined `A / B` name). Try each name and accept the match
 * only when every matching name agrees on the date; a conflict stays null.
 */
export function matchVendorSupportForNames(
  snapshot: VendorSupportSnapshot,
  vendor: string,
  names: readonly (string | null | undefined)[],
): VendorSupportMatch | null {
  const primary = names[0] ?? null;
  const primaryMatch = matchVendorSupportEntry(snapshot, vendor, primary);
  if (primaryMatch) return primaryMatch;

  const candidates = new Set<string>();
  for (const name of names) {
    if (!name) continue;
    candidates.add(name);
    for (const part of name.split(/\s*[/,]\s*/)) {
      if (part) candidates.add(part);
    }
  }
  candidates.delete(primary ?? "");

  const matches: VendorSupportMatch[] = [];
  for (const candidate of candidates) {
    const match = matchVendorSupportEntry(snapshot, vendor, candidate);
    if (match) matches.push(match);
  }
  if (matches.length === 0) return null;

  const dates = new Set(matches.map((match) => match.support.endsAt));
  if (dates.size !== 1) return null;
  return matches[0]!;
}
