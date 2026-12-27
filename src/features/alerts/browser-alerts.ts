export const ALERTS_ENDPOINT = "/api/push/subscribe";

/** Ends this browser's match alerts: out of our database first, then in the browser. Throws if we could not. */
export async function turnOffAlerts(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  const response = await fetch(ALERTS_ENDPOINT, {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  });
  if (!response.ok) throw new Error(`could not remove the alert address: ${response.status}`);
  await subscription.unsubscribe();
}
