import type { Env, Field } from "./types.ts";

/**
 * What is true at this view. Pure: each selected field reads the environment
 * once, and fields that report nothing are omitted rather than sent empty.
 */
export function extract(
  fields: readonly Field[],
  env: Env,
): Record<string, unknown> {
  const payload: Record<string, unknown> = { v: 1 };
  for (const field of fields) {
    const value = field.collect(env);
    if (value !== undefined) payload[field.key] = value;
  }
  return payload;
}
