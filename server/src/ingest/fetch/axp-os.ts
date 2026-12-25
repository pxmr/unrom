import { fetchTreeSnapshot } from "./util.ts";

// The project's site mirror (a GitHub mirror of code.binbash.rocks). Its own
// sitemap is unreachable while axpos.org's nameservers are down, so the roster
// and the per-device facts are read from the markdown the site is rendered
// from: one `content/devices/<Brand>/<codename>.md` per supported device.
export function listDevices(): Promise<string | Error> {
  return fetchTreeSnapshot({
    repo: "AXP-OS/axpos-org",
    branch: "hugo",
    file: /^content\/devices\/(?!changelogs\/)[^/]+\/[^/]+\.md$/i,
    label: "AXP.OS",
    json: false,
  });
}
