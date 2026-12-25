import { parse as parseYaml } from "yaml";

import { androidVersionFromSdk, buildRecord, str } from "./adapter.ts";
import type { NormalizedRomDevice } from "../normalized.ts";

const ROM_ID = "lineageos";
const ROM_NAME = "LineageOS";

interface BuildInfo {
  date: string | null;
  securityPatch: string | null;
  sdkLevel: unknown;
}

/**
 * The fetcher stores the wiki YAML for each device plus the newest OTA build
 * per codename. An older snapshot is a bare array of documents with no builds.
 */
function readSnapshot(raw: string): {
  documents: unknown[];
  builds: Map<string, BuildInfo>;
} {
  const data: unknown = JSON.parse(raw);
  if (Array.isArray(data)) return { documents: data, builds: new Map() };

  const snapshot = (data ?? {}) as { documents?: unknown; builds?: unknown };
  const documents = Array.isArray(snapshot.documents) ? snapshot.documents : [];
  const builds = new Map<string, BuildInfo>();

  for (const build of Array.isArray(snapshot.builds) ? snapshot.builds : []) {
    if (!build || typeof build !== "object") continue;
    const entry = build as {
      codename?: unknown;
      date?: unknown;
      securityPatch?: unknown;
      sdkLevel?: unknown;
    };
    const codename = str(entry.codename);
    if (!codename) continue;
    builds.set(codename, {
      date: str(entry.date),
      securityPatch: str(entry.securityPatch),
      sdkLevel: entry.sdkLevel,
    });
  }

  return { documents, builds };
}

type UnlockStatement = NonNullable<NormalizedRomDevice["bootloaderUnlock"]>;

const UNLOCK_RANK: Record<UnlockStatement["status"], number> = {
  unknown: 0,
  conditional: 1,
  supported: 2,
  unsupported: 3,
};

function unlockStatement(
  meta: Record<string, unknown>,
  sourceUrl: string,
): UnlockStatement | null {
  if (meta.is_unlockable === false) {
    return {
      status: "unsupported",
      summary: "LineageOS wiki marks this device as not unlockable.",
      sourceName: "LineageOS wiki",
      sourceUrl,
      guideUrl: null,
    };
  }
  if (meta.is_unlockable === true) {
    return {
      status: "supported",
      summary: "LineageOS wiki marks this device as unlockable.",
      sourceName: "LineageOS wiki",
      sourceUrl,
      guideUrl: null,
    };
  }
  const command = str(meta.custom_unlock_cmd)?.replace(/\s+/g, " ").trim();
  if (command) {
    return {
      status: "supported",
      summary: `LineageOS wiki provides a device-specific bootloader unlock command: ${command}.`,
      sourceName: "LineageOS wiki",
      sourceUrl,
      guideUrl: null,
    };
  }
  const guide = str(meta.unlock_bootloader_guide);
  if (guide && /^https?:\/\//i.test(guide)) {
    return {
      status: "supported",
      summary:
        "LineageOS wiki links a device-specific bootloader unlock guide.",
      sourceName: "LineageOS wiki",
      sourceUrl,
      guideUrl: guide,
    };
  }
  if (meta.no_oem_unlock_switch === true) {
    return {
      status: "conditional",
      summary:
        "LineageOS wiki notes there is no OEM unlock switch; unlocking may require a device-specific method.",
      sourceName: "LineageOS wiki",
      sourceUrl,
      guideUrl: null,
    };
  }
  return null;
}

/**
 * A codename can appear several times with a numeric `variant` (one model per
 * variant, e.g. `otter` = SHIFTphone 8.0 and 8.1), so documents are merged per
 * codename and every reported model name is kept. The wiki's bootloader-unlock
 * fields are device facts and are carried alongside the LineageOS record.
 */
export function parseLineageOS(raw: string): NormalizedRomDevice[] {
  const { documents, builds } = readSnapshot(raw);

  const merged = new Map<
    string,
    {
      name: string | null;
      names: string[];
      brand: string | null;
      bootloaderUnlock: UnlockStatement | null;
    }
  >();

  for (const document of documents) {
    if (typeof document !== "string") continue;

    const meta = parseYaml(document) as Record<string, unknown>;
    const codename = str(meta.codename);
    if (!codename) continue;

    const sourceUrl = `https://wiki.lineageos.org/devices/${codename}/`;
    const entry = merged.get(codename) ?? {
      name: null,
      names: [],
      brand: str(meta.vendor),
      bootloaderUnlock: null,
    };
    const name = str(meta.name);
    if (name) {
      if (!entry.name) entry.name = name;
      if (!entry.names.includes(name)) entry.names.push(name);
    }
    const statement = unlockStatement(meta, sourceUrl);
    if (
      statement &&
      (!entry.bootloaderUnlock ||
        UNLOCK_RANK[statement.status] >
          UNLOCK_RANK[entry.bootloaderUnlock.status])
    ) {
      entry.bootloaderUnlock = statement;
    }
    merged.set(codename, entry);
  }

  return [...merged].map(([codename, entry]) => {
    const build = builds.get(codename);
    return buildRecord({
      romId: ROM_ID,
      romName: ROM_NAME,
      codename,
      name: entry.name,
      names: entry.names,
      brand: entry.brand,
      referenceUrl: `https://wiki.lineageos.org/devices/${codename}/`,
      referenceKind: "derived",
      // The wiki keeps historical device pages. A codename with no build from
      // the OTA host proves the wiki names the device, not that LineageOS
      // currently builds for it, so it produces no support edge.
      hasBuild: build !== undefined,
      buildDate: build?.date ?? null,
      securityPatch: build?.securityPatch ?? null,
      androidVersion: androidVersionFromSdk(build?.sdkLevel),
      bootloaderUnlock: entry.bootloaderUnlock,
    });
  });
}
