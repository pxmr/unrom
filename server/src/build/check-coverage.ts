import { readFile } from "node:fs/promises";

import { renderCoverage, type CoverageDataset } from "./coverage.ts";
import { COVERAGE_DOC_PATH, JSON_PATH } from "../paths.ts";

// Gate for the generated coverage document. The build is the source of truth,
// so a committed doc that no longer renders from it is stale, not merely old.

function fail(message: string): never {
  console.log(`✗ ${message} → ${COVERAGE_DOC_PATH}`);
  process.exit(1);
}

let rawDataset: string;
try {
  rawDataset = await readFile(JSON_PATH, "utf8");
} catch {
  fail(`no built dataset at ${JSON_PATH}; run npm run build:data first`);
}

let committed: string;
try {
  committed = await readFile(COVERAGE_DOC_PATH, "utf8");
} catch {
  fail("missing generated coverage doc; run npm run coverage:report");
}

const dataset = JSON.parse(rawDataset) as CoverageDataset;
const expected = await renderCoverage(dataset, COVERAGE_DOC_PATH);

if (committed !== expected) {
  fail("coverage doc does not match the dataset; run npm run coverage:report");
}

console.log(
  `✓ coverage doc matches the dataset: ${dataset.roms.length} ROM(s), ` +
    `${dataset.mappings.length} mapping(s) → ${COVERAGE_DOC_PATH}`,
);
