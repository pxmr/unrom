// Builds one beacon: validates the selected field list, generates an entry that
// imports only those fields, and bundles it with esbuild so an unselected field
// is not in the served file at all.
//
//   node build.ts --fields path,title,visit --out public/navprobe.js
//
// Outputs the artifact and a manifest beside it (fields, privacy classes,
// sizes, sha256). Nothing here knows which site it is building for.
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { build } from "esbuild";

import { FIELDS } from "./registry.ts";
import { resolveSelection } from "./selection.ts";

const here = dirname(fileURLToPath(import.meta.url));
const BUDGET_BYTES = 4096;

const args = process.argv.slice(2);
const requested = readOption(args, "--fields");
const out = readOption(args, "--out");
const label = readOption(args, "--name") ?? "navprobe";
const budget = Number(readOption(args, "--budget") ?? BUDGET_BYTES);

if (!requested) fail("--fields is required (comma-separated field names)");
if (!out) fail("--out is required (path to the generated .js)");

const selected = resolveSelection(
  requested
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean),
);

const outputFile = resolve(process.cwd(), out);
const manifestFile = resolve(
  process.cwd(),
  readOption(args, "--manifest") ?? `${out}.json`,
);

const imports = selected
  .map((name) => `import { ${name} } from "./fields/${name}.ts";`)
  .join("\n");

// Identifier code is imported only when an identifier field is selected, so a
// storage-free build does not contain it at all.
const idNames: string[] = [];
if (selected.includes("tab")) idNames.push("resolveTab");
if (selected.includes("visit")) idNames.push("resolveVisit");
const idImports = idNames.length
  ? `\nimport { ${idNames.join(", ")} } from "./ids.ts";`
  : "";
const idArgs = idNames.length
  ? `{ ${idNames
      .map((name) => `${name === "resolveTab" ? "tab" : "visit"}: ${name}`)
      .join(", ")} }`
  : "{}";
const contents = `${imports}${idImports}\nimport { start } from "./install.ts";\nstart([${selected.join(", ")}], ${idArgs});\n`;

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
  banner: {
    js: `/*! ${label} v1 · MIT License · Copyright (c) 2026 The navprobe Authors · fields: ${selected.join(" ")} */`,
  },
});

const code = result.outputFiles?.[0]?.text;
if (code === undefined) fail("esbuild produced no output");

const gzipped = gzipSync(code).length;
if (gzipped > budget) {
  fail(`artifact is ${gzipped} B gzipped, over the ${budget} B budget`);
}

await writeFile(outputFile, code);

const privacy = {
  storage: selected.filter(
    (name) => FIELDS[name as keyof typeof FIELDS].privacy === "storage",
  ),
  persistent: selected.filter(
    (name) => FIELDS[name as keyof typeof FIELDS].privacy === "persistent",
  ),
};

await writeFile(
  manifestFile,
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
  `${outputFile} ${code.length} B (${gzipped} B gzipped) · fields: ${selected.join(", ")}`,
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

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
