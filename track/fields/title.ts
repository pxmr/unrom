import type { Field } from "../types.ts";

export const title: Field = {
  key: "title",
  privacy: "none",
  bytes: 24,
  collect: (env) => env.document.title || undefined,
};
