import type { Field } from "../types.ts";

/** Random per document, held in memory. */
export const tab: Field = {
  key: "tab",
  privacy: "none",
  bytes: 60,
  collect: (env) => env.tab,
};
