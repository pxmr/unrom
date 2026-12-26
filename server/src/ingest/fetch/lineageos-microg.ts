import {
  latestMicroGBuild,
  lineageosMicroGCodenames,
} from "../../sources/lineageos-microg.ts";
import { fetchText, mapLimit } from "./util.ts";

const BASE_URL = "https://download.lineage.microg.org/";

interface VersionEntry {
  codename: string;
  lineageVersion: string;
  androidVersion: string | null;
  filename: string;
}

export async function listDevices(): Promise<string | Error> {
  try {
    const page = await fetchText(BASE_URL);
    const codenames = lineageosMicroGCodenames(page);

    const versions = await mapLimit(codenames, 8, async (codename) => {
      let html: string;
      try {
        html = await fetchText(`${BASE_URL}${encodeURIComponent(codename)}/`);
      } catch {
        return null;
      }
      const latest = latestMicroGBuild(html);
      if (!latest) return null;
      return { codename, ...latest } satisfies VersionEntry;
    });

    return JSON.stringify({
      page,
      versions: versions.filter(
        (entry): entry is VersionEntry => entry !== null,
      ),
    });
  } catch (error) {
    return new Error(
      `Failed to fetch LineageOS for microG devices: ${
        error instanceof Error ? error.message : error
      }`,
      { cause: error },
    );
  }
}
