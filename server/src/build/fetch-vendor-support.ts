import { writeFile } from "node:fs/promises";

import { VENDOR_SUPPORT_PATH } from "../paths.ts";

// Vendor support end dates, fetched from endoflife.date and committed with the
// repository. The snapshot keeps only the fields the matcher reads: the model
// label, the end date and the page a reader can check. A refresh rewrites it;
// the build never calls the network.

const PRODUCTS = {
  pixel: "google",
  oneplus: "oneplus",
  fairphone: "fairphone",
  "motorola-mobility": "motorola",
  "samsung-mobile": "samsung",
  "samsung-galaxy-tab": "samsung",
  nokia: "nokia",
} as const;

interface RawEntry {
  cycle?: unknown;
  releaseLabel?: unknown;
  eol?: unknown;
  link?: unknown;
}

interface SnapshotEntry {
  label: string;
  eol: string;
  link: string | null;
}

const API = "https://endoflife.date/api";

async function fetchProduct(product: string): Promise<SnapshotEntry[]> {
  const response = await fetch(`${API}/${product}.json`);
  if (!response.ok) {
    throw new Error(`${product}: HTTP ${response.status}`);
  }
  const entries = (await response.json()) as RawEntry[];
  return entries.flatMap((entry) => {
    const label =
      typeof entry.releaseLabel === "string"
        ? entry.releaseLabel
        : typeof entry.cycle === "string"
          ? entry.cycle
          : null;
    const eol =
      typeof entry.eol === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.eol)
        ? entry.eol
        : null;
    if (!label || !eol) return [];
    return [
      {
        label,
        eol,
        link: typeof entry.link === "string" ? entry.link : null,
      },
    ];
  });
}

const snapshot = {
  fetchedAt: new Date().toISOString(),
  source: "https://endoflife.date",
  products: {} as Record<string, SnapshotEntry[]>,
};

for (const [product, vendor] of Object.entries(PRODUCTS)) {
  const entries = await fetchProduct(product);
  snapshot.products[vendor] = [
    ...(snapshot.products[vendor] ?? []),
    ...entries,
  ];
}

await writeFile(
  VENDOR_SUPPORT_PATH,
  `${JSON.stringify(snapshot, null, 2)}\n`,
  "utf8",
);

console.log(
  `Wrote ${VENDOR_SUPPORT_PATH}\n` +
    Object.entries(snapshot.products)
      .map(([vendor, entries]) => `  ${vendor}: ${entries.length}`)
      .join("\n"),
);
