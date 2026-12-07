import type { Field } from "../types.ts";

export const language: Field = {
  key: "language",
  privacy: "none",
  bytes: 24,
  collect: (env) => env.navigator.language || undefined,
};
