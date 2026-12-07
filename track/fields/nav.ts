import type { Field } from "../types.ts";

export const nav: Field = {
  key: "nav",
  privacy: "none",
  bytes: 24,
  collect: (env) => env.kind,
};
