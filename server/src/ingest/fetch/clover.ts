import { fetchText, mapLimit } from "./util.ts";

const BASE_URL =
  "https://raw.githubusercontent.com/The-Clover-Project/TheCloverProject.com/main/data/devices.json";

interface CloverDevice {
  codename?: unknown;
}

interface ReleaseEntry {
  codename: string;
  release: string;
}

export async function listDevices(): Promise<string | Error> {
  try {
    const roster = await fetchText(BASE_URL);
    const devices = JSON.parse(roster) as unknown;
    const codenames = (Array.isArray(devices) ? devices : [])
      .map((entry) =>
        entry && typeof entry === "object"
          ? (entry as CloverDevice).codename
          : null,
      )
      .filter(
        (codename): codename is string =>
          typeof codename === "string" && codename !== "",
      );

    const releases = await mapLimit(codenames, 6, async (codename) => {
      try {
        const html = await fetchText(
          `https://thecloverproject.com/download/${encodeURIComponent(codename)}`,
        );
        const match = html.match(/<dt>Last build<\/dt><dd>([^<]+)<\/dd>/);
        return match
          ? ({ codename, release: match[1]!.trim() } satisfies ReleaseEntry)
          : null;
      } catch {
        return null;
      }
    });

    return JSON.stringify({
      roster,
      releases: releases.filter(
        (entry): entry is ReleaseEntry => entry !== null,
      ),
    });
  } catch (error) {
    return new Error(
      `Failed to fetch Clover devices: ${
        error instanceof Error ? error.message : error
      }`,
      { cause: error },
    );
  }
}
