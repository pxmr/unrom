import { buildRecord } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "lineageos-microg";
const ROM_NAME = "LineageOS for microG";
const BASE_URL = "https://download.lineage.microg.org";

// The build host also publishes directories that are not devices.
const NON_DEVICE_DIRS = new Set(["builds", "iodeos", "lineageos"]);

// LineageOS release branch → the Android version it is based on. This is a
// fixed mapping for released branches; an unseen branch stays unknown rather
// than guessing from the number.
const ANDROID_VERSION_BY_LINEAGE_RELEASE: Record<string, string> = {
  "15.1": "8.1",
  "16.0": "9",
  "17.1": "10",
  "18.1": "11",
  "19.0": "12",
  "19.1": "12L",
  "20.0": "13",
  "21.0": "14",
  "22.0": "15",
  "22.1": "15",
  "22.2": "15",
  "23.0": "16",
  "23.1": "16",
  "23.2": "16",
  "24.0": "17",
};

export function androidVersionFromLineageRelease(
  release: string,
): string | null {
  return ANDROID_VERSION_BY_LINEAGE_RELEASE[release.trim()] ?? null;
}

interface IndexRow {
  codename: string;
  buildDate: string | null;
}

function indexRows(raw: string): IndexRow[] {
  const rows: IndexRow[] = [];
  const seen = new Set<string>();

  for (const row of raw.matchAll(/<tr class="file">([\s\S]*?)<\/tr>/g)) {
    const body = row[1];
    const link = body.match(/href="\.\/([^"/]+)\/"/);
    if (!link) continue;

    const codename = link[1].trim();
    if (!codename || NON_DEVICE_DIRS.has(codename.toLowerCase())) continue;
    if (seen.has(codename)) continue;
    seen.add(codename);

    const stamp = body.match(/<time[^>]*datetime="([^"]+)"/)?.[1];
    const buildDate = stamp?.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
    rows.push({ codename, buildDate });
  }

  return rows;
}

export function lineageosMicroGCodenames(raw: string): string[] {
  return indexRows(raw).map((row) => row.codename);
}

export interface MicroGLatestBuild {
  lineageVersion: string;
  androidVersion: string | null;
  filename: string;
}

function newerVersion(a: string, b: string): boolean {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

/**
 * Each device directory lists every published build. The newest build file's
 * `lineage-<release>-<yyyymmdd>-...zip` name gives the release branch that the
 * current build is based on; older files in the same directory are archived
 * builds and do not override it.
 */
export function latestMicroGBuild(html: string): MicroGLatestBuild | null {
  let best: { filename: string; release: string; date: string } | null = null;

  for (const match of html.matchAll(
    /href="\.\/(lineage-(\d+\.\d+)-(\d{8})-microG-[^"]+\.zip)"/g,
  )) {
    const filename = match[1]!;
    const release = match[2]!;
    const date = match[3]!;
    if (
      !best ||
      date > best.date ||
      (date === best.date && newerVersion(release, best.release))
    ) {
      best = { filename, release, date };
    }
  }

  if (!best) return null;
  return {
    lineageVersion: best.release,
    androidVersion: androidVersionFromLineageRelease(best.release),
    filename: best.filename,
  };
}

interface VersionEntry {
  codename?: unknown;
  androidVersion?: unknown;
}

/**
 * The official download host is an Apache directory index; each supported
 * device is a top-level directory named by its codename. Each row also carries
 * the directory's last-modified time, which is the newest build for that device.
 * The fetcher also stores the newest build's Android version per device,
 * derived from its release filename.
 */
export function parseLineageOSMicroG(raw: string): NormalizedRomDevice[] {
  let page = raw;
  const versions = new Map<string, string>();

  if (raw.trimStart().startsWith("{")) {
    const snapshot = JSON.parse(raw) as {
      page?: unknown;
      versions?: unknown;
    };
    if (typeof snapshot.page !== "string") return [];
    page = snapshot.page;
    for (const entry of Array.isArray(snapshot.versions)
      ? snapshot.versions
      : []) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as VersionEntry;
      if (
        typeof item.codename === "string" &&
        typeof item.androidVersion === "string" &&
        item.androidVersion !== ""
      ) {
        versions.set(item.codename, item.androidVersion);
      }
    }
  }

  return indexRows(page).map((row) =>
    buildRecord({
      romId: ROM_ID,
      romName: ROM_NAME,
      codename: row.codename,
      referenceUrl: `${BASE_URL}/${row.codename}/`,
      referenceKind: "derived",
      buildDate: row.buildDate,
      androidVersion: versions.get(row.codename) ?? null,
    }),
  );
}
