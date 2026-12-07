import type { Field } from "../types.ts";

/**
 * Random per visit, shared with every open tab of the origin through
 * BroadcastChannel. Nothing persists after the last tab closes.
 */
export const visit: Field = {
  key: "visit",
  privacy: "storage",
  bytes: 340,
  collect: (env) => env.visit,
};
