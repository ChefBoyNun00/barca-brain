"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { useLanguage, useT } from "@/i18n/language";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const ENDPOINT = "/api/push/subscribe";

type State = "checking" | "off" | "on" | "busy" | "denied" | "ios" | "unsupported" | "error";

/** The browser wants the public key as bytes, not as the URL-safe text we store. */
function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** iPhones only allow push for a site added to the Home Screen; Safari in a tab has no PushManager at all. */
function onIphoneOutsideHomeScreen(): boolean {
  const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const installed = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iphone && !installed;
}

function supported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/**
 * Turns the kick-off reminder and full-time result on or off. Asks the browser for permission only
 * when tapped. Draws nothing until the alert keys are set, so nobody sees a button that cannot work.
 */
export function AlertsButton() {
  const t = useT();
  const language = useLanguage();
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    if (!PUBLIC_KEY) return;
    let cancelled = false;
    const check = async (): Promise<State> => {
      if (onIphoneOutsideHomeScreen()) return "ios";
      if (!supported()) return "unsupported";
      if (Notification.permission === "denied") return "denied";
      if (Notification.permission !== "granted") return "off";
      const registration = await navigator.serviceWorker.register("/sw.js");
      return (await registration.pushManager.getSubscription()) ? "on" : "off";
    };
    check().then(
      (next) => !cancelled && setState(next),
      () => !cancelled && setState("error"),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (!PUBLIC_KEY || state === "checking") return null;

  async function turnOn() {
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("denied");
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY ?? "") }));
      const json = subscription.toJSON();
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, language }),
      });
      if (!response.ok) {
        await subscription.unsubscribe();
        return setState("error");
      }
      setState("on");
    } catch {
      setState("error");
    }
  }

  async function turnOff() {
    setState("busy");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/sw.js");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch(ENDPOINT, {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      setState("off");
    } catch {
      setState("error");
    }
  }

  const message =
    state === "ios" ? t("alerts.ios")
    : state === "denied" ? t("alerts.denied")
    : state === "unsupported" ? t("alerts.unsupported")
    : state === "error" ? t("alerts.error")
    : t("alerts.hint");
  const interactive = state === "off" || state === "on" || state === "busy" || state === "error";

  return (
    <div className="ov-alerts">
      {interactive ? (
        <button
          type="button"
          className="ov-btn"
          disabled={state === "busy"}
          aria-pressed={state === "on"}
          onClick={state === "on" ? turnOff : turnOn}
        >
          <Icon name="bell" />
          {state === "busy" ? t("alerts.busy") : state === "on" ? t("alerts.button.off") : t("alerts.button.on")}
        </button>
      ) : null}
      <p className="ov-alerts-note" role={state === "error" ? "alert" : undefined}>
        {message}
      </p>
    </div>
  );
}
