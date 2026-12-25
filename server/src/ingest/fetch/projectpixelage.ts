import { fetchWithTimeout as fetch } from "./util.ts";

const BASE_URL =
  "https://api.github.com/repos/ProjectPixelage/pixelage_ota/contents/devices";

interface GitHubFile {
  name: string;
  download_url: string;
  type: string;
}

interface Device {
  datetime: number;
  filename: string;
  id: string;
  romtype: string;
  size: number;
  url: string;
  version: string;
}

export async function listDevices(): Promise<string | Error> {
  // Step 1: List all device files in the directory
  const response = await fetch(BASE_URL);
  if (!response.ok) {
    return new Error(
      `Failed to fetch Project PixelAge device list: ${response.statusText}`,
    );
  }

  const files = (await response.json()) as GitHubFile[];

  // Filter only JSON files
  const jsonFiles = files.filter(
    (file) => file.type === "file" && file.name.endsWith(".json"),
  );

  const devices: Device[] = [];

  // Step 2: Fetch each device JSON file. A fetch failure or malformed JSON
  // fails the whole source so a partial snapshot never replaces the last
  // complete one. An empty device file carries no build entry and is skipped.
  for (const file of jsonFiles) {
    const deviceResponse = await fetch(file.download_url);
    if (!deviceResponse.ok) {
      throw new Error(
        `Failed to fetch device ${file.name}: ${deviceResponse.statusText}`,
      );
    }

    const text = await deviceResponse.text();
    if (!text || text.trim() === "") continue;

    const data = JSON.parse(text);
    if (data.response && data.response.length > 0) {
      // Add codename from filename (remove .json extension)
      const device: Device = {
        ...data.response[0],
        codename: file.name.replace(".json", ""),
      };
      devices.push(device);
    }
  }

  return JSON.stringify(devices);
}
