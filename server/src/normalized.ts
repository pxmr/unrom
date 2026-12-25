import { z } from "zod";

// `brand` (the marketing brand a source reports) is kept only as an internal
// signal for deriving the manufacturer/vendor; it is neither stored nor exposed.
export const normalizedRomDeviceSchema = z.object({
  romId: z.string().min(1),
  romName: z.string().min(1),
  codename: z.string().min(1),
  name: z.string().nullable(),
  // Every model name the source reports for this codename. Rosters that list
  // hardware variants (e.g. LineageOS `variant: 1|2`) name one model per
  // variant; collapsing them loses facts, so keep them all.
  names: z.array(z.string()).default([]),
  brand: z.string().nullable(),
  referenceUrl: z.string().nullable(),
  // How the citation was obtained. `observed` means the source itself named the
  // URL; `derived` means the pipeline built it from the codename, so it must be
  // verified before it is published.
  referenceKind: z.enum(["observed", "derived"]).default("observed"),
  // The codename the source's entry is keyed by, when it differs from
  // `codename` (e.g. a combined `sweet/sweetin` entry). Proves which variant
  // covers which.
  reportedCodename: z.string().nullable().default(null),
  // A source can list a device before it ships a build for it (PixelOS keeps
  // the entry `active` with an empty `download_link`). The entry still proves
  // the source names the device, so it stays in the snapshot, but it is not
  // support: no build edge is published for it.
  hasBuild: z.boolean().default(true),
  // What the newest build the source lists reports. `YYYY-MM-DD`; null when the
  // source does not publish the fact.
  buildDate: z.string().nullable().default(null),
  securityPatch: z.string().nullable().default(null),
  // Android version reported by the newest build (`os_sdk_level` translated to
  // the public version, e.g. `17`); null when the source does not publish it.
  androidVersion: z.string().nullable().default(null),
  // Whether the source calls this build the project's own. `unknown` when it
  // publishes no statement; never inferred from the roster or the filename.
  buildKind: z.enum(["official", "unofficial", "unknown"]).default("unknown"),
  // A relock statement the source makes about this device, in its own words.
  // Device-scoped by construction; ROM-wide statements live in `data/relock.ts`.
  relock: z
    .object({
      status: z.enum(["supported", "unsupported", "unknown"]),
      summary: z.string().min(1),
      sourceUrl: z.string().min(1),
      verifiedAt: z.string().min(1),
    })
    .nullable()
    .default(null),
  // A device-scoped bootloader-unlock statement the source publishes, in its
  // own words. The build stamps `checkedAt` from source health.
  bootloaderUnlock: z
    .object({
      status: z.enum(["supported", "conditional", "unsupported", "unknown"]),
      summary: z.string().min(1),
      sourceName: z.string().min(1),
      sourceUrl: z.string().min(1),
      guideUrl: z.string().min(1).nullable().default(null),
    })
    .nullable()
    .default(null),
  // A lifecycle statement the source makes about this device on this ROM,
  // in its own words (e.g. /e/OS's "legacy — unsupported" note). Pair-scoped:
  // another ROM may still support the device. Null when the source says nothing.
  lifecycle: z
    .object({
      status: z.enum(["supported", "unsupported", "unknown"]),
      summary: z.string().min(1),
      sourceUrl: z.string().min(1),
    })
    .nullable()
    .default(null),
});

export type NormalizedRomDevice = z.infer<typeof normalizedRomDeviceSchema>;
