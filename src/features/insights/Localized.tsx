"use client";

// The Insights page's pieces that depend on the visitor's language: team names, scores, dates.
// The page itself renders on the server; these switch on the client.

import type { CSSProperties } from "react";
import { useLanguage, useT } from "@/i18n/language";
import { formatScore } from "@/i18n/numbers";
import { displayCompetition, displayTeam, formatKickoff, formatMatchDate } from "../home/format";
import { describeOutcome, outcomeLetter, type MatchOutcome } from "../home/season-story";

/** A club name in the visitor's language, kept whole inside Hebrew text. */
export function Team({ name }: { name: string }) {
  return <bdi>{displayTeam(name, useLanguage())}</bdi>;
}

/** A competition as fans in the visitor's language name it. */
export function Competition({ name }: { name: string }) {
  return <bdi>{displayCompetition(name, useLanguage())}</bdi>;
}

/** Barça's goals first, in the order the visitor reads a score. */
export function Score({ goalsFor, goalsAgainst }: { goalsFor: number; goalsAgainst: number }) {
  return <>{formatScore(useLanguage(), goalsFor, goalsAgainst)}</>;
}

/** Safari writes an English date with "at" where the server writes a comma. Both are right, so the server's stays. */
export function Kickoff({ date }: { date: Date }) {
  return <span suppressHydrationWarning>{formatKickoff(date, useLanguage())}</span>;
}

/** The latest results as letters, oldest first. The letter carries the meaning, not the colour. */
export function FormStrip({ outcomes }: { outcomes: MatchOutcome[] }) {
  const t = useT();
  const language = useLanguage();
  const summary = outcomes.map((outcome) => describeOutcome(outcome, language)).join(", ");
  return (
    <span className="form-pips ins-strip" role="img" aria-label={t("form.aria", { summary })}>
      {outcomes.map((outcome, index) => (
        <span
          key={index}
          className="form-pip"
          data-outcome={outcome}
          data-prev={index > 0 ? outcomes[index - 1] : undefined}
          style={{ "--i": index } as CSSProperties}
        >
          {outcomeLetter(outcome, language)}
        </span>
      ))}
    </span>
  );
}

/** A match day, short: "2 Dec" in English, in Hebrew month names in Hebrew. */
export function MatchDay({ date }: { date: Date }) {
  return <bdi>{formatMatchDate(date, useLanguage())}</bdi>;
}
