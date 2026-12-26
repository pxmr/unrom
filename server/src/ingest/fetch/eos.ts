import { eosDeviceVersion, eosInstallUnlock } from "../../sources/eos.ts";
import { fetchText, mapLimit } from "./util.ts";

const BASE_URL = "https://doc.e.foundation/devices";

interface RelockEntry {
  codename: string;
  status: "supported" | "unsupported";
  summary: string;
  sourceUrl: string;
  verifiedAt: string;
}

interface UnlockEntry {
  codename: string;
  status: "supported" | "conditional" | "unsupported" | "unknown";
  summary: string;
  sourceUrl: string;
  guideUrl: string | null;
}

interface VersionEntry {
  codename: string;
  androidVersion: string;
  buildKind: "official" | "unofficial" | "unknown";
}

/**
 * The devices index lists the current roster; each device page states whether
 * its bootloader can be locked again after /e/OS is installed ("Bootloader
 * lockable" / "Bootloader not lockable"), and each device's install guide has
 * the device-scoped unlocking steps and caveats. Both statements are per
 * device, so they are fetched per device.
 */
export async function listDevices(): Promise<string | Error> {
  try {
    const verifiedAt = new Date().toISOString().slice(0, 10);
    const page = await fetchText(BASE_URL);
    const codenames = [
      ...new Set(
        [...page.matchAll(/class=["']?chip["']?>([^<]+)</g)]
          .map((match) => match[1].trim())
          .filter(Boolean),
      ),
    ];

    const statements = await mapLimit(codenames, 6, async (codename) => {
      const sourceUrl = `${BASE_URL}/${encodeURIComponent(codename)}`;
      const installUrl = `${sourceUrl}/install`;
      const [html, installHtml] = await Promise.all([
        fetchText(sourceUrl),
        fetchText(installUrl).catch(() => null),
      ]);
      const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

      let relock: RelockEntry | null = null;
      if (/Bootloader not lockable/i.test(text)) {
        relock = {
          codename,
          status: "unsupported",
          summary:
            '/e/OS lists the bootloader as "not lockable" for this device.',
          sourceUrl,
          verifiedAt,
        };
      } else if (/Bootloader lockable/i.test(text)) {
        relock = {
          codename,
          status: "supported",
          summary: '/e/OS lists the bootloader as "lockable" for this device.',
          sourceUrl,
          verifiedAt,
        };
      }

      const unlockStatement = installHtml
        ? eosInstallUnlock(installHtml, installUrl)
        : null;
      const unlock: UnlockEntry | null = unlockStatement
        ? { codename, ...unlockStatement }
        : null;

      const versionStatement = eosDeviceVersion(html);
      const version: VersionEntry | null = versionStatement
        ? { codename, ...versionStatement }
        : null;

      return { relock, unlock, version };
    });

    return JSON.stringify({
      page,
      relock: statements
        .map((entry) => entry.relock)
        .filter((entry): entry is RelockEntry => entry !== null),
      unlock: statements
        .map((entry) => entry.unlock)
        .filter((entry): entry is UnlockEntry => entry !== null),
      versions: statements
        .map((entry) => entry.version)
        .filter((entry): entry is VersionEntry => entry !== null),
    });
  } catch (error) {
    return new Error(
      `Failed to fetch /e/OS devices: ${
        error instanceof Error ? error.message : error
      }`,
      { cause: error },
    );
  }
}
