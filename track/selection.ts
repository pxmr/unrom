import { FIELDS } from "./registry.ts";
import type { Field } from "./types.ts";

/**
 * Validates a requested field list and adds anything it depends on. Order is
 * kept as requested, dependencies first, so the payload and the bundle are
 * deterministic for a given list.
 */
export function resolveSelection(
  names: readonly string[],
  fields: Record<string, Field> = FIELDS,
): string[] {
  const selected: string[] = [];
  const seen = new Set<string>();

  const add = (name: string): void => {
    const field = fields[name];
    if (!field) throw new Error(`Unknown field: ${name}`);
    if (seen.has(name)) return;
    for (const dep of field.deps ?? []) add(dep);
    seen.add(name);
    selected.push(name);
  };

  for (const name of names) add(name);
  return selected;
}
