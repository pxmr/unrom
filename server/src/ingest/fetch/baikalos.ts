import { fetchTreeSnapshot } from "./util.ts";

// One OTA document per device at the repository root; the file name is the
// codename. The tree API keeps the whole roster to one request.
export function listDevices(): Promise<string | Error> {
  return fetchTreeSnapshot({
    repo: "BaikalOS/android_vendor_BaikalOTA",
    branch: "13.0",
    file: /^[A-Za-z0-9_-]+\.json$/,
    label: "BaikalOS",
  });
}
