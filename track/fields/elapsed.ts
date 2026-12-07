import type { Field } from "../types.ts";

/** Milliseconds from navigation start to the moment the event was sent. */
export const elapsed: Field = {
  key: "elapsed",
  privacy: "none",
  bytes: 24,
  collect: (env) => Math.round(env.elapsed),
};
