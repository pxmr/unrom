import { elapsed } from "./fields/elapsed.ts";
import { language } from "./fields/language.ts";
import { nav } from "./fields/nav.ts";
import { path } from "./fields/path.ts";
import { query } from "./fields/query.ts";
import { referrer } from "./fields/referrer.ts";
import { screen } from "./fields/screen.ts";
import { tab } from "./fields/tab.ts";
import { title } from "./fields/title.ts";
import { visit } from "./fields/visit.ts";
import type { Field } from "./types.ts";

/**
 * Every fact the beacon can collect, one row each. The build selects from this
 * table, so a field that is not selected is not bundled — the shipped file has
 * no code that could read it.
 */
export const FIELDS = {
  path,
  query,
  title,
  referrer,
  screen,
  language,
  nav,
  elapsed,
  tab,
  visit,
} satisfies Record<string, Field>;

export type FieldName = keyof typeof FIELDS;

/** What unrom collects: page facts plus one visit id shared by its tabs. */
export const DEFAULT_FIELDS: readonly FieldName[] = [
  "path",
  "query",
  "title",
  "referrer",
  "screen",
  "language",
  "nav",
  "elapsed",
  "tab",
  "visit",
];
