import { fetchSource } from "./util.ts";

// The devices page is server-rendered; each card carries the model, codename
// and newest build date.
const URL = "https://halogenos.org/devices";

export function listDevices(): Promise<string | Error> {
  return fetchSource("Halogen OS", URL);
}
