"use client";

// The Insights page's pieces that depend on the visitor's language: team names, scores, dates.
// The page itself renders on the server; these switch on the client.

import type { CSSProperties } from "react";
import type { Meeting } from "@/domain/match-stats";
import { useLanguage, useT } from "@/i18n/language";
import { formatScore } from "@/i18n/numbers";
import { displayCompetition, displayTeam, formatKickoff, formatMatchDate } from "../home/format";
import { describeOutcome, outcomeLetter, type MatchOutcome } from "../home/season-story";
import { Crest } from "./Face";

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

export function Kickoff({ date }: { date: Date }) {
  return <>{formatKickoff(date, useLanguage())}</>;
}

/** A sentence from the dictionary whose {opponent} is a club name in the visitor's language. */
export function TextWithTeam({
  k,
  opponent,
  as = "opponent",
  vars = {},
}: {
  k: Parameters<ReturnType<typeof useT>>[0];
  opponent: string;
  /** The placeholder the club name fills: {opponent} unless the sentence says {team}. */
  as?: "opponent" | "team";
  vars?: Record<string, string | number>;
}) {
  const t = useT();
  const language = useLanguage();
  return <>{t(k, { ...vars, [as]: displayTeam(opponent, language) })}</>;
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

export function OutcomeLetter({ outcome }: { outcome: MatchOutcome }) {
  return <>{outcomeLetter(outcome, useLanguage())}</>;
}

/** One line per past meeting with the next opponent, newest first. */
export function MeetingList({ meetings }: { meetings: Meeting[] }) {
  const t = useT();
  const language = useLanguage();
  return (
    <ol className="ins-meetings">
      {meetings.map((meeting) => {
        const outcome: MatchOutcome =
          meeting.goalsFor > meeting.goalsAgainst ? "W" : meeting.goalsFor < meeting.goalsAgainst ? "L" : "D";
        return (
          <li key={meeting.kickoffAt.toISOString()}>
            <span className="form-pip" data-outcome={outcome} aria-label={describeOutcome(outcome, language)}>
              {outcomeLetter(outcome, language)}
            </span>
            <span className="ins-meeting-score">{formatScore(language, meeting.goalsFor, meeting.goalsAgainst)}</span>
            <span className="ins-meeting-where">{t(meeting.isHome ? "insights.h2h.home" : "insights.h2h.away")}</span>
            <span className="ins-meeting-meta">
              {meeting.competition ? `${displayCompetition(meeting.competition, language)} · ` : ""}
              {formatMatchDate(meeting.kickoffAt, language)} {meeting.kickoffAt.getUTCFullYear()}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export type CrestResult = {
  key: string;
  outcome: MatchOutcome;
  opponent: string;
  logoUrl: string | null;
  goalsFor: number;
  goalsAgainst: number;
};

/**
 * Recent results as the opponents' crests, oldest first, each with its result letter and score.
 * The letter carries the meaning; the crest says who it was against.
 */
export function FormCrests({ results, compact = false }: { results: CrestResult[]; compact?: boolean }) {
  const t = useT();
  const language = useLanguage();
  const summary = results
    .map(
      (result) =>
        `${describeOutcome(result.outcome, language)} ${formatScore(language, result.goalsFor, result.goalsAgainst)} ${displayTeam(result.opponent, language)}`,
    )
    .join(", ");
  return (
    <ol className="ins-crests" data-compact={compact ? "" : undefined} role="img" aria-label={t("form.aria", { summary })}>
      {results.map((result, index) => (
        <li key={result.key} className="ins-crest-result" style={{ "--i": index } as CSSProperties}>
          <span className="ins-crest-frame">
            {result.logoUrl ? (
              <Crest url={result.logoUrl} size={28} fit />
            ) : (
              <span className="ins-crest-initial">{displayTeam(result.opponent, language).slice(0, 1)}</span>
            )}
          </span>
          <span className="form-pip" data-outcome={result.outcome}>
            {outcomeLetter(result.outcome, language)}
          </span>
          <span className="ins-crest-score">{formatScore(language, result.goalsFor, result.goalsAgainst)}</span>
        </li>
      ))}
    </ol>
  );
}

/** A match day, short: "2 Dec" in English, in Hebrew month names in Hebrew. */
export function MatchDay({ date }: { date: Date }) {
  return <bdi>{formatMatchDate(date, useLanguage())}</bdi>;
}

/** "Atleti (2 Dec), Celta (5 Dec)": played matches whose numbers have not come in. */
export function MatchList({ matches }: { matches: { name: string; date: Date }[] }) {
  const language = useLanguage();
  return (
    <>
      {matches.map((match, index) => (
        <span key={`${match.name}-${match.date.toISOString()}`}>
          {index > 0 && ", "}
          <bdi>{displayTeam(match.name, language)}</bdi> (<bdi>{formatMatchDate(match.date, language)}</bdi>)
        </span>
      ))}
    </>
  );
}

/** A match day without the kick-off time: for matches already played. */
export function MatchDate({ date }: { date: Date }) {
  return <>{formatMatchDate(date, useLanguage())}</>;
}
