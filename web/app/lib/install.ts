import type { RomSupport } from "@/lib/types";

/**
 * The install guide a project publishes, when unrom records one. Shared by
 * the device–ROM page and the device table so the label and priority agree.
 */
export function installLink(
  rom: Pick<RomSupport, "installUrl" | "projectInstallUrl">,
): { url: string; label: string } | null {
  if (rom.installUrl) {
    return { url: rom.installUrl, label: "Official install guide" };
  }
  if (rom.projectInstallUrl) {
    return { url: rom.projectInstallUrl, label: "Project install guide" };
  }
  return null;
}
