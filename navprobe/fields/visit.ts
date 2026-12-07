import type { Field } from "../types.ts";

/**
 * Random per visit, held in memory and shared with the origin's open pages
 * through BroadcastChannel. Ends when the last page holding it closes.
 */
export const visit: Field = {
  key: "visit",
  privacy: "none",
  bytes: 340,
  collect: (env) => env.visit,
};
