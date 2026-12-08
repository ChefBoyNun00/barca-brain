"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { LANGUAGE_STORAGE_KEY as STORAGE_KEY } from "@/config/display";
import { FIRST_VISIT_LANGUAGE } from "./first-visit";
import {
  LANGUAGES,
  RTL_LANGUAGES,
  translate,
  type Language,
  type TextKey,
  type TextVars,
} from "./dictionary";

const CHANGE_EVENT = "barca-brain:language-change";

function read(): Language {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.find((language) => language === stored) ?? FIRST_VISIT_LANGUAGE;
  } catch {
    // Storage blocked (some private modes): no saved choice, so the first-visit language.
    return FIRST_VISIT_LANGUAGE;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * The chosen language, or FIRST_VISIT_LANGUAGE if none was chosen. The server always renders
 * English; the layout script hides the page until the switch, so a Hebrew reader never sees English.
 */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, read, () => "en");
}

export function setLanguage(language: Language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Without storage the choice lasts until the page reloads.
  }
  document.documentElement.lang = language;
  // Hebrew reads right to left, so the whole layout mirrors.
  document.documentElement.dir = RTL_LANGUAGES.includes(language) ? "rtl" : "ltr";
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** For client components: const t = useT(); t("nav.home"). */
export function useT() {
  const language = useLanguage();
  return (key: TextKey, vars?: TextVars) => translate(language, key, vars);
}

/**
 * For server components whose content, not only its words, depends on the language. Both versions
 * are sent to the browser, because only the browser knows which language was chosen.
 */
export function ByLanguage({ en, he }: Record<Language, ReactNode>) {
  return <>{useLanguage() === "he" ? he : en}</>;
}

/** For server components: <T k="home.explore" /> writes the text in the visitor's language. */
export function T({ k, vars }: { k: TextKey; vars?: TextVars }) {
  return <>{useT()(k, vars)}</>;
}
