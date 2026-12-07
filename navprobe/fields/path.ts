import type { Field } from "../types.ts";

export const path: Field = {
  key: "path",
  privacy: "none",
  bytes: 24,
  collect: (env) => env.location.pathname,
};
