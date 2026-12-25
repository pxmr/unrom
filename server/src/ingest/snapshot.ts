import {
  ALLOWED_EMPTY_FILES,
  COMPLETE_FIELDS,
  hasPublishedFact,
  sources,
} from "../sources/registry.ts";
import {
  PLAY_DEVICES_FILE,
  parsePlayDevices,
} from "../sources/play-devices.ts";

/**
 * The fetched payload must parse to at least one record and keep every fact a
 * source publishes for every build before it replaces a committed snapshot. A
 * source that returns an empty roster, an error page or partial data is a
 * failed fetch, not a new smaller dataset: keeping the previous snapshot is
 * what lets the rest of a refresh still publish. Normalize parses the snapshot
 * again later; this check only guards the write.
 */
export function snapshotProblem(file: string, raw: string): string | null {
  if (raw.trim() === "") return "empty response";
  try {
    // The Play catalogue feeds the device catalogue, not a ROM roster, so it
    // has no normalizer in the source registry; validate it with its parser.
    if (file === PLAY_DEVICES_FILE) {
      return parsePlayDevices(raw).length > 0 ? null : "parsed to no records";
    }
    const normalizer = sources.find((source) => source.file === file);
    if (!normalizer) return `no normalizer for ${file}`;
    const records = normalizer.parse(raw);
    if (records.length === 0 && !ALLOWED_EMPTY_FILES.has(file)) {
      return "parsed to no records";
    }
    const complete = COMPLETE_FIELDS[file];
    if (complete) {
      const built = records.filter((record) => record.hasBuild);
      if (built.length === 0) return "parsed no built records";
      for (const fact of complete) {
        const missing = built
          .filter((record) => !hasPublishedFact(record, fact))
          .map((record) => record.codename)
          .sort();
        if (missing.length > 0) {
          return `missing ${fact} on built record(s): ${missing.join(", ")}`;
        }
      }
    }
  } catch (error) {
    return `does not parse: ${
      error instanceof Error ? error.message : String(error)
    }`;
  }
  return null;
}
