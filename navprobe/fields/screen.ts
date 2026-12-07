import type { Field } from "../types.ts";

export const screen: Field = {
  key: "screen",
  privacy: "none",
  bytes: 24,
  collect: (env) => `${env.screen.width}x${env.screen.height}`,
};
