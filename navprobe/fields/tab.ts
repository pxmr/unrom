import type { Field } from "../types.ts";

/** Random per document, from sessionStorage; no coordination, no timer. */
export const tab: Field = {
  key: "tab",
  privacy: "storage",
  bytes: 60,
  collect: (env) => env.tab,
};
