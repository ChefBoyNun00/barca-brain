"use client";

// The visitor's answer to the privacy question. Kept in their browser only. No answer means no.

import { useSyncExternalStore } from "react";
import { z } from "zod";
import {
  CONSENT_LASTS_DAYS,
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  type ConsentPurpose,
} from "@/config/privacy";

const DAY_MS = 86_400_000;

const ConsentSchema = z.object({
  version: z.literal(CONSENT_VERSION),
  decidedAt: z.number(),
  visits: z.boolean(),
  memory: z.boolean(),
}) satisfies z.ZodType<{ version: number; decidedAt: number } & Record<ConsentPurpose, boolean>>;

export type Consent = z.infer<typeof ConsentSchema>;
export type ConsentChoices = Record<ConsentPurpose, boolean>;

export const ALLOW_ALL: ConsentChoices = { visits: true, memory: true };
export const REFUSE_ALL: ConsentChoices = { visits: false, memory: false };

/** The saved answer, or null when there is none, it is too old, or the question has changed since. */
export function parseConsent(saved: string | null, now: number): Consent | null {
  if (!saved) return null;
  let json: unknown;
  try {
    json = JSON.parse(saved);
  } catch {
    return null;
  }
  const parsed = ConsentSchema.safeParse(json);
  if (!parsed.success) return null;
  const age = now - parsed.data.decidedAt;
  return age >= 0 && age < CONSENT_LASTS_DAYS * DAY_MS ? parsed.data : null;
}

/** "waiting": on the server, before the browser's answer is known. "ask": nobody has answered yet. */
export type ConsentState = "waiting" | "ask" | Consent;

const listeners = new Set<() => void>();
let current: ConsentState | undefined;

/** Global Privacy Control: a browser setting that says no on the visitor's behalf. */
const saysNoByItself = () =>
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

function read(): ConsentState {
  if (current !== undefined) return current;
  let saved: Consent | null = null;
  try {
    saved = parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY), Date.now());
  } catch {
    // Storage blocked: ask, and remember the answer for this visit only.
  }
  current = saved ?? (saysNoByItself() ? { version: CONSENT_VERSION, decidedAt: Date.now(), ...REFUSE_ALL } : "ask");
  return current;
}

function subscribe(listener: () => void) {
  // Another tab may answer the question.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== CONSENT_STORAGE_KEY) return;
    current = undefined;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function saveConsent(choices: ConsentChoices) {
  const next: Consent = { version: CONSENT_VERSION, decidedAt: Date.now(), ...choices };
  current = next;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Without storage the answer lasts for this visit.
  }
  listeners.forEach((listener) => listener());
}

export const useConsent = (): ConsentState => useSyncExternalStore(subscribe, read, () => "waiting");

const allows = (state: ConsentState, purpose: ConsentPurpose) => typeof state === "object" && state[purpose];

/** For code outside components. Browser only. */
export const isAllowed = (purpose: ConsentPurpose): boolean => allows(read(), purpose);

/** For components: true only after a clear yes. */
export const useAllowed = (purpose: ConsentPurpose): boolean => allows(useConsent(), purpose);
