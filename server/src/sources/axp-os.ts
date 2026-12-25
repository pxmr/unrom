import { parse as parseYaml } from "yaml";

import { androidVersionFromName, buildRecord } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "axp-os";
const ROM_NAME = "AXP.OS";
const VERIFIED_AT = "2026-12-25";

// The site mirror holds the markdown file each device page is generated from.
// GitHub paths are case-sensitive, so the citation uses the path verbatim.
const SITE = "https://github.com/AXP-OS/axpos-org/blob/hugo";
const DEVICE_FILE = /^content\/devices\/([^/]+)\/([^/]+)\.md$/;

interface TreeEntry {
  type?: string;
  path?: string;
}

interface SnapshotFile {
  path?: unknown;
  text?: unknown;
}

function frontmatter(text: string | null): Record<string, unknown> {
  if (!text || !text.startsWith("---")) return {};
  const end = text.indexOf("\n---", 3);
  if (end === -1) return {};
  try {
    const parsed = parseYaml(text.slice(3, end).replace(/^\r?\n/, ""));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function relockStatement(
  meta: Record<string, unknown>,
  sourceUrl: string,
): NormalizedRomDevice["relock"] {
  const values = [meta.relockable_pro, meta.relockable_slim]
    .map((value) =>
      typeof value === "string"
        ? value
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase()
        : "",
    )
    .filter(Boolean);
  if (values.includes("yes")) {
    return {
      status: "supported",
      summary: 'AXP.OS device page lists relockable as "yes".',
      sourceUrl,
      verifiedAt: VERIFIED_AT,
    };
  }
  if (values.includes("no")) {
    return {
      status: "unsupported",
      summary: 'AXP.OS device page lists relockable as "no".',
      sourceUrl,
      verifiedAt: VERIFIED_AT,
    };
  }
  return null;
}

/**
 * The project's site tree lists one `content/devices/<Brand>/<codename>.md` per
 * supported device. Newer snapshots carry each file's markdown text, which
 * supplies the page's relock statement; older tree-only snapshots still yield
 * the roster. Other files share the directory: `_index.md`, per-variant build
 * files (`fp_<codename>_pro`) and installation guides. Only a file one
 * directory below `content/devices` is a device.
 */
export function parseAxpOs(raw: string): NormalizedRomDevice[] {
  const parsed = JSON.parse(raw) as {
    tree?: TreeEntry[];
    files?: SnapshotFile[];
  };
  const entries: Array<{ path: string; text: string | null }> = Array.isArray(
    parsed.files,
  )
    ? parsed.files.flatMap((file) =>
        typeof file.path === "string"
          ? [
              {
                path: file.path,
                text: typeof file.text === "string" ? file.text : null,
              },
            ]
          : [],
      )
    : (parsed.tree ?? []).flatMap((entry) =>
        entry.type === "blob" && typeof entry.path === "string"
          ? [{ path: entry.path, text: null }]
          : [],
      );

  const records: NormalizedRomDevice[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    const match = DEVICE_FILE.exec(entry.path);
    if (!match) continue;

    const [, brand, codename] = match;
    // The changelog pages and section indexes share the directory but are not
    // devices.
    if (brand.toLowerCase() === "changelogs") continue;
    if (codename === "_index") continue;
    if (seen.has(codename)) continue;
    seen.add(codename);

    const sourceUrl = `${SITE}/${entry.path}`;
    const meta = frontmatter(entry.text);
    records.push(
      buildRecord({
        romId: ROM_ID,
        romName: ROM_NAME,
        codename,
        brand: brand.toLowerCase(),
        referenceUrl: sourceUrl,
        referenceKind: "derived",
        androidVersion: androidVersionFromName(
          meta.android_pro ?? meta.android_slim,
        ),
        relock: relockStatement(meta, sourceUrl),
      }),
    );
  }

  return records;
}
