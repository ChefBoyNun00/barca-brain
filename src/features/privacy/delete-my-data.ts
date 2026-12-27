import { STORAGE_PREFIX } from "@/config/privacy";
import { turnOffAlerts } from "../alerts/browser-alerts";

function forgetAll(storage: Storage) {
  for (const key of Object.keys(storage)) {
    if (key.startsWith(STORAGE_PREFIX)) storage.removeItem(key);
  }
}

/**
 * Removes everything the app keeps about this browser: the match-alert address in our database, then
 * all that is saved in the browser. Alerts go first: if our server cannot be reached this throws,
 * and the visitor is told, rather than hearing "deleted" while the address is still there.
 */
export async function deleteMyData(): Promise<void> {
  await turnOffAlerts();
  forgetAll(window.localStorage);
  forgetAll(window.sessionStorage);
}
