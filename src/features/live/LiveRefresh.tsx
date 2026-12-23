"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { LIVE_PAGE_CHECK_MS } from "@/config/live";

/** The version in a reply, or undefined when it cannot be read: then nothing is redrawn. */
async function fetchVersion(signal: AbortSignal): Promise<string | null | undefined> {
  try {
    const response = await fetch("/api/live", { signal });
    if (!response.ok) return undefined;
    const body: unknown = await response.json();
    const version = (body as { version?: unknown } | null)?.version;
    return typeof version === "string" || version === null ? version : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Redraws the page when the live feed has something newer than what is on screen. `shown` is the
 * reading the page was drawn with, so a goal in the first seconds is not missed. Rests while the
 * page is in the background.
 */
export function LiveRefresh({ shown }: { shown?: Date }) {
  const router = useRouter();
  const seen = useRef<string | null | undefined>(shown?.toISOString());

  useEffect(() => {
    const controller = new AbortController();
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const version = await fetchVersion(controller.signal);
      if (version === undefined || controller.signal.aborted) return;
      const changed = seen.current !== undefined && seen.current !== version;
      seen.current = version;
      if (changed) router.refresh();
    };
    const onVisible = () => {
      // Back from the background: what is on screen may be long out of date.
      if (document.visibilityState === "visible") router.refresh();
    };
    void check();
    const timer = setInterval(check, LIVE_PAGE_CHECK_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  return null;
}
