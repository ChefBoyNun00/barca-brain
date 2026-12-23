"use client";

import { useLanguage } from "@/i18n/language";
import { describeOutcome, outcomeLetter, type MatchOutcome } from "../home/season-story";

/** A win, a draw or a defeat as one letter in its colour, with the whole word for screen readers. */
export function OutcomeBadge({ outcome }: { outcome: MatchOutcome | null }) {
  const language = useLanguage();
  if (!outcome) return null;
  return (
    <span className="ov-badge" data-outcome={outcome} title={describeOutcome(outcome, language)}>
      <span aria-hidden="true">{outcomeLetter(outcome, language)}</span>
      <span className="sr-only">{describeOutcome(outcome, language)}</span>
    </span>
  );
}
