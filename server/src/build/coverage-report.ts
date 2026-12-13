import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { renderCoverage, type CoverageDataset } from "./coverage.ts";
import { COVERAGE_DOC_PATH, JSON_PATH } from "../paths.ts";

// Writes docs/coverage.md from the built dataset. The refresh runs it right
// after `build:data`, so no coverage count is ever typed by hand.

function fail(message: string): never {
  console.log(`✗ ${message}`);
  process.exit(1);
}

let raw: string;
try {
  raw = await readFile(JSON_PATH, "utf8");
} catch {
  fail(`no built dataset at ${JSON_PATH}; run npm run build:data first`);
}

const dataset = JSON.parse(raw) as CoverageDataset;
const markdown = await renderCoverage(dataset, COVERAGE_DOC_PATH);

await mkdir(dirname(COVERAGE_DOC_PATH), { recursive: true });
await writeFile(COVERAGE_DOC_PATH, markdown, "utf8");

console.log(
  `✓ wrote ${COVERAGE_DOC_PATH}: ${dataset.roms.length} ROM(s), ` +
    `${dataset.mappings.length} mapping(s)`,
);
