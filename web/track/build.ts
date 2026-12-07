// Builds the beacon for one deployment: validates the selected field list,
// generates an entry that imports only those fields, and bundles it with
// esbuild so an unselected field is not in the served file at all.
//
//   npm run build:track -- --fields path,title,visit
//
// Outputs `public/track.js` and `track/manifest.json` (fields, sizes, hash).
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { build } from "esbuild";

import { DEFAULT_FIELDS, FIELDS } from "./registry.ts";
import { resolveSelection } from "./selection.ts";

const here = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = `${here}/../public/track.js`;
const MANIFEST_FILE = `${here}/manifest.json`;
const BUDGET_BYTES = 4096;

const args = process.argv.slice(2);
const requested = readOption(args, "--fields");
const selected = resolveSelection(
  requested
    ? requested
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
    : DEFAULT_FIELDS,
);

const imports = selected
  .map((name) => `import { ${name} } from "./fields/${name}.ts";`)
  .join("\n");
const contents = `${imports}\nimport { start } from "./core.ts";\nstart([${selected.join(", ")}]);\n`;

const result = await build({
  stdin: {
    contents,
    resolveDir: here,
    sourcefile: "entry.ts",
    loader: "ts",
  },
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2020",
  minify: true,
  legalComments: "none",
  write: false,
  banner: { js: `/* unrom track v1 · ${selected.join(" ")} */` },
});

const code = result.outputFiles[0].text;
const gzipped = gzipSync(code).length;

if (gzipped > BUDGET_BYTES) {
  console.error(
    `track.js is ${gzipped} B gzipped, over the ${BUDGET_BYTES} B budget`,
  );
  process.exit(1);
}

await writeFile(OUT_FILE, code);

const privacy = {
  storage: selected.filter(
    (name) => FIELDS[name as keyof typeof FIELDS].privacy === "storage",
  ),
  persistent: selected.filter(
    (name) => FIELDS[name as keyof typeof FIELDS].privacy === "persistent",
  ),
};

await writeFile(
  MANIFEST_FILE,
  `${JSON.stringify(
    {
      version: 1,
      fields: selected,
      privacy,
      bytes: code.length,
      gzip: gzipped,
      sha256: createHash("sha256").update(code).digest("hex"),
    },
    null,
    2,
  )}\n`,
);

console.log(
  `track.js ${code.length} B (${gzipped} B gzipped) · fields: ${selected.join(", ")}`,
);
console.log(`privacy: ${describePrivacy(privacy)}`);

function readOption(argv: string[], name: string): string | undefined {
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === name) return argv[index + 1];
    if (value.startsWith(`${name}=`)) return value.slice(name.length + 1);
  }
  return undefined;
}

function describePrivacy(summary: {
  storage: string[];
  persistent: string[];
}): string {
  if (summary.persistent.length > 0) {
    return `stores ${summary.persistent.join(", ")} persistently; ${summary.storage.join(", ")} for the visit`;
  }
  if (summary.storage.length > 0)
    return `device storage for ${summary.storage.join(", ")}; nothing persistent`;
  return "nothing stored on the device";
}
