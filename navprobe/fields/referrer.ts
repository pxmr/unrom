import type { Field } from "../types.ts";

export const referrer: Field = {
  key: "referrer",
  privacy: "none",
  bytes: 24,
  collect: (env) => env.document.referrer || undefined,
};
