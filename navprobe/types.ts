/** How a report was reached: the browser's own vocabulary, not a policy. */
export type NavigationKind =
  "load" | "reload" | "traverse" | "push" | "replace" | "restore";

/**
 * What enabling a field costs the reader, and therefore which disclosure the
 * build has to carry:
 *
 * - `none`: nothing is stored or read on the device. Identifiers held in
 *   memory and shared over BroadcastChannel count here.
 * - `storage`: device storage, discarded when the tab or app closes.
 * - `persistent`: device storage that survives a restart.
 */
export type Privacy = "none" | "storage" | "persistent";

/**
 * The environment handed to fields: live references to the browser objects,
 * never pre-read values. A field that is not selected is not bundled, so the
 * only code that touches `document.title` or `navigator.language` is the field
 * that reports it.
 */
export interface Env {
  /** How the current document or entry was reached. */
  kind: NavigationKind;
  /** Milliseconds since the document's navigation started. */
  elapsed: number;
  location: Pick<Location, "pathname" | "search" | "hostname">;
  document: Pick<Document, "title" | "referrer">;
  screen: Pick<Screen, "width" | "height">;
  navigator: Pick<Navigator, "language">;
  /** Present only when the build includes `tab` or a field that depends on it. */
  tab?: string;
  /** Present only when the build includes `visit`. */
  visit?: string;
}

export interface Field {
  /** Payload key. Also the name used to select the field in the build. */
  key: string;
  privacy: Privacy;
  /** Rough contribution to the artifact, for the size estimate. */
  bytes: number;
  /** Fields this one cannot work without; the build adds them automatically. */
  deps?: string[];
  collect(env: Env): string | number | undefined;
}
