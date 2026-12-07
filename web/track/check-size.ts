// Caps the served beacon. The file's whole value is being small enough to read
// and cheap enough to fetch, so a regression should fail the build, not be
// noticed later.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BUDGET = 4096;
const source = readFileSync(new URL("../public/track.js", import.meta.url));
const gzipped = gzipSync(source).length;

if (gzipped > BUDGET) {
  console.error(
    `track.js is ${gzipped} B gzipped, over the ${BUDGET} B budget`,
  );
  process.exit(1);
}

console.log(`track.js ${source.length} B (${gzipped} B gzipped)`);
