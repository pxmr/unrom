import type { Field } from "../types.ts";

/** The raw query string, leading `?` included; absent when there is none. */
export const query: Field = {
  key: "query",
  privacy: "none",
  bytes: 24,
  collect: (env) => env.location.search || undefined,
};
