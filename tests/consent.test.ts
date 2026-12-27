import { describe, expect, it } from "vitest";
import { CONSENT_LASTS_DAYS, CONSENT_PURPOSES, CONSENT_STORAGE_KEY, CONSENT_VERSION, STORAGE_PREFIX } from "@/config/privacy";
import { DISPLAY_STORAGE_KEY } from "@/config/accessibility";
import { ENDING_PICKS_STORAGE_KEY, INTRO_STORAGE_KEY, LANGUAGE_STORAGE_KEY } from "@/config/display";
import { NEWS_VISIT_STORAGE_KEY } from "@/config/news";
import { ALLOW_ALL, parseConsent, REFUSE_ALL } from "@/features/privacy/consent";

const NOW = Date.UTC(2026, 11, 27);
const DAY = 86_400_000;
const saved = (over: object = {}) =>
  JSON.stringify({ version: CONSENT_VERSION, decidedAt: NOW - DAY, ...ALLOW_ALL, ...over });

describe("the privacy answer", () => {
  it("counts only when it is a clear, recent answer to today's question", () => {
    expect(parseConsent(saved(), NOW)).toMatchObject(ALLOW_ALL);
    expect(parseConsent(saved(REFUSE_ALL), NOW)).toMatchObject(REFUSE_ALL);
    expect(parseConsent(null, NOW)).toBeNull();
    expect(parseConsent("not json", NOW)).toBeNull();
    expect(parseConsent(saved({ visits: "yes" }), NOW)).toBeNull();
    expect(parseConsent(saved({ version: CONSENT_VERSION + 1 }), NOW)).toBeNull();
    expect(parseConsent(saved({ decidedAt: NOW - CONSENT_LASTS_DAYS * DAY }), NOW)).toBeNull();
    expect(parseConsent(saved({ decidedAt: NOW + DAY }), NOW)).toBeNull();
  });

  it("covers every purpose in both shortcuts", () => {
    for (const purpose of CONSENT_PURPOSES) {
      expect(ALLOW_ALL[purpose]).toBe(true);
      expect(REFUSE_ALL[purpose]).toBe(false);
    }
  });
});

it("everything saved in the browser is found by 'delete my data'", () => {
  const keys = [
    CONSENT_STORAGE_KEY, DISPLAY_STORAGE_KEY, ENDING_PICKS_STORAGE_KEY, INTRO_STORAGE_KEY, LANGUAGE_STORAGE_KEY,
    NEWS_VISIT_STORAGE_KEY,
  ];
  for (const key of keys) expect(key.startsWith(STORAGE_PREFIX)).toBe(true);
});
