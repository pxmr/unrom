import { parseSparkOS } from "../../sources/sparkos.ts";
import { fetchText, mapLimit } from "./util.ts";

const BASE_URL = "https://spark-os.tech/download";

interface ReleaseEntry {
  codename: string;
  release: string;
}

function pageText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function listDevices(): Promise<string | Error> {
  try {
    const page = await fetchText(BASE_URL);
    const codenames = parseSparkOS(page).map((record) => record.codename);

    const releases = await mapLimit(codenames, 6, async (codename) => {
      try {
        const html = await fetchText(
          `${BASE_URL}/${encodeURIComponent(codename)}`,
        );
        const match = pageText(html).match(
          /Latest Release\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})/,
        );
        return match
          ? ({ codename, release: match[1]! } satisfies ReleaseEntry)
          : null;
      } catch {
        return null;
      }
    });

    return JSON.stringify({
      page,
      releases: releases.filter(
        (entry): entry is ReleaseEntry => entry !== null,
      ),
    });
  } catch (error) {
    return new Error(
      `Failed to fetch SparkOS devices: ${
        error instanceof Error ? error.message : error
      }`,
      { cause: error },
    );
  }
}
