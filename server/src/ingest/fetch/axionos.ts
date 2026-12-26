import { normalizeBuildKind, normalizeDate } from "../../sources/adapter.ts";
import { fetchWithTimeout as fetch, mapLimit } from "./util.ts";

const BASE_URL =
  "https://raw.githubusercontent.com/AxionAOSP/official_devices/main/api/downloads.json";

interface OtaDevice {
  codename?: unknown;
  status?: unknown;
  ota?: { gms?: unknown; vanilla?: unknown };
}

interface OtaBuild {
  datetime?: unknown;
  romtype?: unknown;
  filename?: unknown;
}

interface BuildEntry {
  codename: string;
  buildDate: string;
  buildKind: "official" | "unofficial" | "unknown";
  filename: string | null;
}

export async function listDevices(): Promise<string | Error> {
  try {
    const response = await fetch(BASE_URL);
    if (!response.ok) {
      return new Error(
        `Failed to fetch AxionOS devices: ${response.statusText}`,
      );
    }
    const roster = await response.text();
    const data = JSON.parse(roster) as { devices?: unknown };
    const devices = Array.isArray(data.devices) ? data.devices : [];

    const active = devices.filter((entry): entry is OtaDevice => {
      if (!entry || typeof entry !== "object") return false;
      const device = entry as OtaDevice;
      return (
        device.status === "active" &&
        typeof device.codename === "string" &&
        device.codename !== ""
      );
    });

    const builds = await mapLimit(active, 6, async (device) => {
      const codename = device.codename as string;
      const urls = [device.ota?.gms, device.ota?.vanilla].filter(
        (url): url is string =>
          typeof url === "string" && /^https?:\/\//i.test(url),
      );
      let best: {
        time: number;
        buildDate: string;
        buildKind: BuildEntry["buildKind"];
        filename: string | null;
      } | null = null;

      for (const url of urls) {
        try {
          const response = await fetch(url);
          if (!response.ok) continue;
          const payload = (await response.json()) as { response?: unknown };
          const items = Array.isArray(payload.response) ? payload.response : [];
          for (const item of items) {
            if (!item || typeof item !== "object") continue;
            const build = item as OtaBuild;
            const buildDate = normalizeDate(build.datetime);
            if (!buildDate) continue;
            const time = Number(build.datetime);
            if (!Number.isFinite(time)) continue;
            if (!best || time > best.time) {
              best = {
                time,
                buildDate,
                buildKind: normalizeBuildKind(build.romtype),
                filename:
                  typeof build.filename === "string" ? build.filename : null,
              };
            }
          }
        } catch {
          // A missing or malformed OTA document leaves this device undated.
        }
      }

      return best
        ? ({
            codename,
            buildDate: best.buildDate,
            buildKind: best.buildKind,
            filename: best.filename,
          } satisfies BuildEntry)
        : null;
    });

    return JSON.stringify({
      roster,
      builds: builds.filter((entry): entry is BuildEntry => entry !== null),
    });
  } catch (error) {
    return new Error(
      `Failed to fetch AxionOS devices: ${
        error instanceof Error ? error.message : error
      }`,
      { cause: error },
    );
  }
}
