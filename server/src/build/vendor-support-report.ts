import { readFile, writeFile } from "node:fs/promises";

import {
  VENDOR_SUPPORT_VENDORS,
  isVendorSupportLink,
  matchVendorSupport,
  normalizeVendorSupportName,
  vendorSupportLookupKey,
  type VendorSupportEntry,
  type VendorSupportSnapshot,
} from "../data/vendor-support.ts";
import {
  JSON_PATH,
  VENDOR_SUPPORT_PATH,
  VENDOR_SUPPORT_REPORT_PATH,
} from "../paths.ts";

interface DeviceRow {
  vendor: string;
  codename: string;
  name: string | null;
}

interface NearMiss {
  vendor: string;
  codename: string;
  name: string;
  normalized: string;
  reason: "parenthetical-variant" | "token-overlap";
}

interface UnmatchedEntry {
  label: string;
  eol: string;
  link: string | null;
  reason: "no-vendor-link" | "conflicting-dates" | "not-matched";
  nearMisses: NearMiss[];
}

interface VendorReport {
  entries: number;
  labels: number;
  vendorLinkedEntries: number;
  matchedLabels: number;
  unmatchedLabels: number;
  matchedDevices: number;
  unmatched: UnmatchedEntry[];
}

interface Report {
  generatedAt: string;
  snapshot: { fetchedAt: string; source: string };
  summary: {
    entries: number;
    labels: number;
    vendorLinkedEntries: number;
    noVendorLinkEntries: number;
    matchedLabels: number;
    unmatchedLabels: number;
    matchedDevices: number;
  };
  vendors: Record<string, VendorReport>;
}

const snapshot = JSON.parse(
  await readFile(VENDOR_SUPPORT_PATH, "utf8"),
) as VendorSupportSnapshot;
const dataset = JSON.parse(await readFile(JSON_PATH, "utf8")) as {
  devices: DeviceRow[];
};

function strippedParenthetical(value: string, vendor: string): string {
  return normalizeVendorSupportName(value.replace(/\([^)]*\)/g, " "), vendor);
}

function tokens(value: string): Set<string> {
  return new Set(value.split(" ").filter((token) => token.length >= 2));
}

function nearMisses(
  vendor: string,
  label: string,
  devices: readonly DeviceRow[],
): NearMiss[] {
  const normalizedLabel = normalizeVendorSupportName(label, vendor);
  const labelTokens = tokens(normalizedLabel);
  const misses: NearMiss[] = [];
  for (const device of devices) {
    if (!device.name) continue;
    const normalized = normalizeVendorSupportName(device.name, vendor);
    if (strippedParenthetical(device.name, vendor) === normalizedLabel) {
      misses.push({
        vendor: device.vendor,
        codename: device.codename,
        name: device.name,
        normalized,
        reason: "parenthetical-variant",
      });
      continue;
    }
    const overlap = [...tokens(normalized)].filter((token) =>
      labelTokens.has(token),
    );
    if (overlap.length > 0) {
      misses.push({
        vendor: device.vendor,
        codename: device.codename,
        name: device.name,
        normalized,
        reason: "token-overlap",
      });
    }
  }
  return misses.slice(0, 8);
}

const vendors: Record<string, VendorReport> = {};
const summary: Report["summary"] = {
  entries: 0,
  labels: 0,
  vendorLinkedEntries: 0,
  noVendorLinkEntries: 0,
  matchedLabels: 0,
  unmatchedLabels: 0,
  matchedDevices: 0,
};

for (const vendor of VENDOR_SUPPORT_VENDORS) {
  const entries = snapshot.products[vendor] ?? [];
  const devices = dataset.devices.filter((device) => device.vendor === vendor);
  const byLabel = new Map<string, VendorSupportEntry[]>();
  for (const entry of entries) {
    const key = normalizeVendorSupportName(entry.label, vendor);
    const list = byLabel.get(key) ?? [];
    list.push(entry);
    byLabel.set(key, list);
  }

  const matchedLabels = new Set<string>();
  let matchedDevices = 0;
  for (const device of devices) {
    if (!device.name) continue;
    const match = matchVendorSupport(snapshot, vendor, device.name);
    if (!match) continue;
    const key = vendorSupportLookupKey(device.name, vendor);
    const candidates = byLabel.has(key)
      ? [key]
      : key.endsWith(" 5g") && byLabel.has(key.slice(0, -3))
        ? [key.slice(0, -3)]
        : [];
    const label = candidates.find((candidate) =>
      (byLabel.get(candidate) ?? []).some(
        (entry) =>
          isVendorSupportLink(vendor, entry.link) &&
          entry.eol === match.endsAt &&
          entry.link === match.sourceUrl,
      ),
    );
    if (!label) continue;
    matchedLabels.add(label);
    matchedDevices++;
  }

  const unmatched: UnmatchedEntry[] = [];
  for (const [label, group] of byLabel) {
    if (matchedLabels.has(label)) continue;
    const cited = group.filter((entry) =>
      isVendorSupportLink(vendor, entry.link),
    );
    const dates = new Set(group.map((entry) => entry.eol));
    const reason: UnmatchedEntry["reason"] =
      cited.length === 0
        ? "no-vendor-link"
        : dates.size !== 1
          ? "conflicting-dates"
          : "not-matched";
    unmatched.push({
      label: group[0]?.label ?? label,
      eol: group[0]?.eol ?? "",
      link: group[0]?.link ?? null,
      reason,
      nearMisses:
        reason === "not-matched"
          ? nearMisses(vendor, group[0]?.label ?? label, devices)
          : [],
    });
  }

  const vendorLinkedEntries = entries.filter((entry) =>
    isVendorSupportLink(vendor, entry.link),
  ).length;
  vendors[vendor] = {
    entries: entries.length,
    labels: byLabel.size,
    vendorLinkedEntries,
    matchedLabels: matchedLabels.size,
    unmatchedLabels: unmatched.length,
    matchedDevices,
    unmatched,
  };
  summary.entries += entries.length;
  summary.labels += byLabel.size;
  summary.vendorLinkedEntries += vendorLinkedEntries;
  summary.noVendorLinkEntries += entries.length - vendorLinkedEntries;
  summary.matchedLabels += matchedLabels.size;
  summary.unmatchedLabels += unmatched.length;
  summary.matchedDevices += matchedDevices;
}

const report: Report = {
  generatedAt: new Date().toISOString(),
  snapshot: { fetchedAt: snapshot.fetchedAt, source: snapshot.source },
  summary,
  vendors,
};
await writeFile(
  VENDOR_SUPPORT_REPORT_PATH,
  JSON.stringify(report, null, 2) + "\n",
  "utf8",
);

const nearCount = Object.values(vendors)
  .flatMap((vendor) => vendor.unmatched)
  .reduce((sum, entry) => sum + entry.nearMisses.length, 0);
console.log(
  `Vendor support report: ${summary.matchedLabels}/${summary.labels} labels matched, ` +
    `${summary.matchedDevices} device(s) dated, ${summary.noVendorLinkEntries} entry(s) without a vendor link, ` +
    `${nearCount} near miss(es) → ${VENDOR_SUPPORT_REPORT_PATH}`,
);
