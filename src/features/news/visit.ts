"use client";

// What is new since this reader was last here. The browser keeps two times and nothing else:
// when this visit's "new" starts counting from, and when the reader was last seen.

import { useEffect, useSyncExternalStore } from "react";
import { NEWS_VISIT_GAP_MINUTES, NEWS_VISIT_STORAGE_KEY } from "@/config/news";

const MINUTE_MS = 60_000;

/** Null on a first visit, when everything is new and so nothing is worth marking. */
export function newSince(saved: string | null, now: number): number | null {
  const [since, seen] = (saved ?? "").split(",").map(Number);
  if (!seen || !Number.isFinite(seen)) return null;
  // Back within minutes is the same visit, so a reload keeps the same marks.
  if (now - seen < NEWS_VISIT_GAP_MINUTES * MINUTE_MS) return since || null;
  return seen;
}

/** Worked out once per visit, so moving between stories does not clear the marks. */
let since: number | null | undefined;

function read(): number | null {
  if (since !== undefined) return since;
  try {
    since = newSince(window.localStorage.getItem(NEWS_VISIT_STORAGE_KEY), Date.now());
  } catch {
    since = null; // Storage blocked: no memory of a last visit.
  }
  return since;
}

const never = () => () => {};

/** The time after which a story is new to this reader, or null on a first visit. */
export const useNewSince = () => useSyncExternalStore(never, read, () => null);

/** Writes this visit down, once the news has actually been shown. */
export function useRememberVisit() {
  const from = useNewSince();
  useEffect(() => {
    try {
      window.localStorage.setItem(NEWS_VISIT_STORAGE_KEY, `${from ?? 0},${Date.now()}`);
    } catch {
      // Without storage nothing is marked as new next time.
    }
  }, [from]);
}
