"use client";

// Players' and coaches' names in the visitor's language: Hebrew letters as the Israeli press writes
// them, from PERSON_NAMES_HE. A name not listed stays in Latin letters, kept whole by <bdi>.

import { PERSON_NAMES_HE } from "@/config/names-he";
import type { Language, TextKey, TextVars } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";

/**
 * `full` is the whole name; `short` the name for a pitch or a tight label. `englishShort` is the
 * English short form when it needs telling apart ("E. García"); otherwise the last word is used.
 */
export function personName(name: string, language: Language, form: "full" | "short" = "full", englishShort?: string): string {
  const hebrew = language === "he" ? PERSON_NAMES_HE[name] : undefined;
  if (hebrew) return form === "full" ? hebrew.full : (hebrew.short ?? hebrew.full.split(/\s+/).at(-1) ?? hebrew.full);
  if (form === "full") return name;
  return englishShort ?? name.trim().split(/\s+/).at(-1) ?? name;
}

export function Person({ name, short = false, englishShort }: { name: string; short?: boolean; englishShort?: string }) {
  return <bdi>{personName(name, useLanguage(), short ? "short" : "full", englishShort)}</bdi>;
}

/** "Lamine Yamal" → "LY", "לאמין ימאל" → "לי": the letters on a face with no photo. */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

/** A sentence from the dictionary whose placeholders in `people` are names, shown in the visitor's language. */
export function TextWithPeople({
  k,
  people,
  short = false,
  vars = {},
}: {
  k: TextKey;
  people: Record<string, string>;
  short?: boolean;
  vars?: TextVars;
}) {
  const language = useLanguage();
  const t = useT();
  const names = Object.fromEntries(
    Object.entries(people).map(([key, name]) => [key, personName(name, language, short ? "short" : "full")]),
  );
  return <>{t(k, { ...vars, ...names })}</>;
}
