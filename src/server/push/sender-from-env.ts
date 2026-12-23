import { getEnvVars } from "@/config/env";
import type { SendPush } from "./send-alerts";
import { createWebPushSender } from "./web-push-sender";

/** Null until the alert keys are set, so scores and news keep working without them. */
export function createSenderFromEnv(): SendPush | null {
  if (!process.env.VAPID_PRIVATE_KEY) return null;
  const keys = getEnvVars(["VAPID_PRIVATE_KEY", "VAPID_SUBJECT", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]);
  return createWebPushSender({
    subject: keys.VAPID_SUBJECT,
    publicKey: keys.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    privateKey: keys.VAPID_PRIVATE_KEY,
  });
}
