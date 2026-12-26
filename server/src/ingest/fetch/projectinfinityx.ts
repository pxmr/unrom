import { normalizeDate } from "../../sources/adapter.ts";
import { fetchWithTimeout as fetch, mapLimit } from "./util.ts";

// Union the current Android 17 branch with the older Android 16 branch so
// devices that have not moved forward stay covered.
const REFS = ["17", "16"] as const;
const CONTENTS_URL = (ref: string) =>
  `https://api.github.com/repos/ProjectInfinity-X/official_devices/contents/devices?ref=${ref}`;
const RAW_BASE = (ref: string) =>
  `https://raw.githubusercontent.com/ProjectInfinity-X/official_devices/${ref}/`;

interface GitHubFile {
  name: string;
  download_url: string | null;
  type: string;
  ref?: string;
}

interface BuildEntry {
  codename: string;
  buildDate: string;
  androidVersion: string;
  filename: string | null;
}

interface BuildDocument {
  response?: Array<{
    timestamp?: unknown;
    filename?: unknown;
  }>;
}

export async function listDevices(): Promise<string | Error> {
  try {
    const files = new Map<string, GitHubFile>();

    for (const ref of REFS) {
      const response = await fetch(CONTENTS_URL(ref));
      if (!response.ok) {
        return new Error(
          `Failed to fetch Project Infinity X ${ref} device list: ${response.statusText}`,
        );
      }

      const entries = (await response.json()) as GitHubFile[];
      for (const entry of entries) {
        if (entry.type !== "file" || !entry.name.endsWith(".json")) continue;
        if (!entry.download_url) continue;
        const key = entry.name.toLowerCase();
        if (files.has(key)) continue;
        files.set(key, { ...entry, ref });
      }
    }

    const list = [...files.values()];
    const devices = await mapLimit(list, 6, async (file) => {
      if (!file.download_url) return null;
      const deviceResponse = await fetch(file.download_url);
      if (!deviceResponse.ok) {
        throw new Error(
          `Failed to fetch device ${file.name}: ${deviceResponse.statusText}`,
        );
      }
      return (await deviceResponse.json()) as unknown;
    });

    const builds = await mapLimit(list, 6, async (file) => {
      const ref = file.ref ?? "17";
      const base = RAW_BASE(ref);
      let best: {
        time: number;
        buildDate: string;
        filename: string | null;
      } | null = null;
      for (const variant of ["gapps", "vanilla"]) {
        try {
          const response = await fetch(`${base}${variant}/${file.name}`);
          if (!response.ok) continue;
          const payload = (await response.json()) as BuildDocument;
          const items = Array.isArray(payload.response) ? payload.response : [];
          for (const item of items) {
            if (!item || typeof item !== "object") continue;
            const buildDate = normalizeDate(item.timestamp);
            const time = Number(item.timestamp);
            if (!buildDate || !Number.isFinite(time)) continue;
            if (!best || time > best.time) {
              best = {
                time,
                buildDate,
                filename:
                  typeof item.filename === "string" ? item.filename : null,
              };
            }
          }
        } catch {
          // A missing variant document leaves this device undated.
        }
      }
      if (!best) return null;
      return {
        codename: file.name.replace(/\.json$/i, ""),
        buildDate: best.buildDate,
        androidVersion: ref,
        filename: best.filename,
      } satisfies BuildEntry;
    });

    return JSON.stringify({
      devices: devices.filter((entry) => entry !== null),
      builds: builds.filter((entry): entry is BuildEntry => entry !== null),
    });
  } catch (error) {
    return new Error(
      `Failed to fetch Project Infinity X devices: ${
        error instanceof Error ? error.message : error
      }`,
      { cause: error },
    );
  }
}
