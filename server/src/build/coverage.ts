import { format, resolveConfig } from "prettier";

import type { Mapping, RomDetail } from "@unrom/contract";

// The coverage document is generated from the built dataset so the counts in it
// cannot drift: a refresh regenerates it, and `check:coverage` fails when the
// committed file no longer matches the build. Prose that describes method stays
// hand-written in DATASET.md; numbers live here.

export interface CoverageDataset {
  devices: unknown[];
  roms: RomDetail[];
  mappings: Mapping[];
}

const pad = (value: string) => value;

function table(headers: string[], rows: string[][]): string[] {
  return [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(pad).join(" | ")} |`),
  ];
}

function lastFetch(rom: RomDetail): string {
  const successes = rom.sourceHealth
    .map((entry) => entry.lastSuccessAt)
    .filter((value): value is string => value !== null);
  if (successes.length === 0) return "never";
  const latest = successes.sort().at(-1) as string;
  return latest.slice(0, 10);
}

export async function renderCoverage(
  dataset: CoverageDataset,
  filePath: string,
): Promise<string> {
  const { roms, mappings } = dataset;

  const withDate = mappings.filter(
    (mapping) =>
      mapping.build?.date !== null && mapping.build?.date !== undefined,
  );
  const withAndroidVersion = mappings.filter((mapping) =>
    Boolean(mapping.build?.androidVersion),
  );
  const relockSupported = mappings.filter(
    (mapping) => mapping.relock?.status === "supported",
  );
  const relockUnsupported = mappings.filter(
    (mapping) => mapping.relock?.status === "unsupported",
  );
  const verifiedBoot = mappings.filter(
    (mapping) => mapping.verifiedBoot !== null,
  );
  const evidence = mappings.filter(
    (mapping) =>
      (mapping.build?.date !== null && mapping.build?.date !== undefined) ||
      mapping.relock !== null ||
      mapping.verifiedBoot !== null,
  );
  const statedKind = mappings.filter(
    (mapping) => mapping.buildKind !== "unknown",
  );
  const legacy = mappings.filter(
    (mapping) => mapping.lifecycle?.status === "unsupported",
  );
  const legacyByRom = new Map<string, number>();
  for (const mapping of legacy) {
    legacyByRom.set(mapping.romId, (legacyByRom.get(mapping.romId) ?? 0) + 1);
  }

  const totals = table(
    ["Fact", "Count"],
    [
      ["Devices", dataset.devices.length.toLocaleString("en-US")],
      ["ROM projects", roms.length.toLocaleString("en-US")],
      ["Device–ROM mappings", mappings.length.toLocaleString("en-US")],
      ["Mappings with a build date", withDate.length.toLocaleString("en-US")],
      [
        "Mappings with an Android version",
        withAndroidVersion.length.toLocaleString("en-US"),
      ],
      [
        "Mappings documenting relock supported",
        relockSupported.length.toLocaleString("en-US"),
      ],
      [
        "Mappings documenting relock unsupported",
        relockUnsupported.length.toLocaleString("en-US"),
      ],
      [
        "Mappings with a verified-boot statement",
        verifiedBoot.length.toLocaleString("en-US"),
      ],
      [
        "Mappings with evidence (a date, relock or verified boot)",
        evidence.length.toLocaleString("en-US"),
      ],
      [
        "Mappings whose source states official or unofficial",
        statedKind.length.toLocaleString("en-US"),
      ],
      [
        "Mappings the source marks legacy/unsupported",
        legacy.length.toLocaleString("en-US"),
      ],
    ],
  );

  const sorted = [...roms].sort(
    (a, b) => b.deviceCount - a.deviceCount || a.name.localeCompare(b.name),
  );

  const perRom = table(
    [
      "ROM",
      "Status",
      "Devices",
      "Legacy",
      "With a build",
      "Newest build",
      "Roster updated",
      "Last fetch",
    ],
    sorted.map((rom) => [
      rom.name,
      rom.status,
      rom.deviceCount.toLocaleString("en-US"),
      (legacyByRom.get(rom.id) ?? 0).toLocaleString("en-US"),
      (rom.build?.devicesWithBuild ?? 0).toLocaleString("en-US"),
      rom.build?.newest ?? "none",
      rom.rosterUpdatedAt ?? "unknown",
      lastFetch(rom),
    ]),
  );

  const markdown = [
    "# Coverage",
    "",
    "Generated from the built dataset by `npm run coverage:report`; do not edit",
    "by hand. `npm run check:coverage` fails when this file and the build",
    "disagree, and every refresh regenerates it. The method, the sources and the",
    "per-project notes live in [`../DATASET.md`](../DATASET.md).",
    "",
    "A count of zero means the dataset holds no statement from a project, not that",
    "the property is absent: see the neutrality rule in",
    "[`../AGENTS.md`](../AGENTS.md).",
    "",
    "## Totals",
    "",
    ...totals,
    "",
    "## Per ROM",
    "",
    "`Devices` counts the pairs the source currently lists as supported;",
    "`Legacy` counts pairs the source lists but marks legacy/unsupported, which",
    "still appear in mappings and device pages. `With a build` is how many of the",
    "ROM's current devices report a build date, out of `Devices`. `Roster updated`",
    "is the newest commit in the project's tracked roster repository; `Last fetch`",
    "is when the pipeline last read the source behind the ROM, not when its newest",
    "build shipped.",
    "",
    ...perRom,
    "",
  ].join("\n");

  const options = (await resolveConfig(filePath)) ?? {};
  return format(markdown, { ...options, parser: "markdown" });
}
