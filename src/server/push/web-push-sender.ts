import webpush from "web-push";
import type { SendPush } from "./send-alerts";

/** The real sender: Web Push with our VAPID keys. Kept out of send-alerts.ts so tests never touch the network. */
export function createWebPushSender(keys: { subject: string; publicKey: string; privateKey: string }): SendPush {
  webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  return async (subscription, message) => {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify(message),
        { TTL: 3600, urgency: "high" },
      );
      return "sent";
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      return status === 404 || status === 410 ? "gone" : "failed";
    }
  };
}
