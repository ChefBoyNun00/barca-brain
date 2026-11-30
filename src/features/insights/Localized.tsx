"use client";

// The Insights page's pieces that depend on the visitor's language: team names, scores, dates,
// and the hand-written history. The page itself renders on the server; these switch on the client.

import type { CSSProperties } from "react";
import { CLUB_RECORDS } from "@/config/club-records";
import { HISTORY_MOMENTS } from "@/config/history";
import { HISTORY_MOMENTS_HE } from "@/config/history-he";
import type { Meeting } from "@/domain/match-stats";
import { useLanguage, useT } from "@/i18n/language";
import { formatScore } from "@/i18n/numbers";
import { displayCompetition, displayTeam, formatKickoff, formatMatchDate } from "../home/format";
import { describeOutcome, outcomeLetter, type MatchOutcome } from "../home/season-story";
import { thisWeekInHistory } from "./insights";

/** A club name in the visitor's language, kept whole inside Hebrew text. */
export function Team({ name }: { name: string }) {
  return <bdi>{displayTeam(name, useLanguage())}</bdi>;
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
  vars = {},
}: {
  k: Parameters<ReturnType<typeof useT>>[0];
  opponent: string;
  vars?: Record<string, string | number>;
}) {
  const t = useT();
  const language = useLanguage();
  return <>{t(k, { ...vars, opponent: displayTeam(opponent, language) })}</>;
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

function whenLabel(daysAway: number, t: ReturnType<typeof useT>): string {
  if (daysAway === 0) return t("insights.week.today");
  if (daysAway === -1) return t("insights.week.yesterday");
  if (daysAway === 1) return t("insights.week.tomorrow");
  return daysAway < 0
    ? t("insights.week.daysAgo", { count: -daysAway })
    : t("insights.week.inDays", { count: daysAway });
}

/** Moments from the club's history whose anniversary is this week. Nothing at all when none is. */
export function ThisWeekInHistory({ now }: { now: Date }) {
  const t = useT();
  const language = useLanguage();
  const moments = thisWeekInHistory(HISTORY_MOMENTS, now);
  if (moments.length === 0) return null;
  return (
    <div className="ins-block">
      <h3 className="stats-heading">{t("insights.week.title")}</h3>
      <ol className="ins-week">
        {moments.map((moment) => {
          const hebrew = language === "he" ? HISTORY_MOMENTS_HE[moment.id] : undefined;
          const words = hebrew ?? moment;
          return (
            <li key={moment.id}>
              <p className="ins-week-when">
                {whenLabel(moment.daysAway, t)} · {words.when} ·{" "}
                {t("insights.week.years", { count: now.getUTCFullYear() - moment.year })}
              </p>
              <p className="ins-week-title">{words.title}</p>
              <p className="ins-week-story">{words.story}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ClubRecords() {
  const language = useLanguage();
  return (
    <ul className="ins-records">
      {CLUB_RECORDS.map((record) => {
        const words = record[language];
        return (
          <li key={record.id}>
            <span className="ins-record-figure">{record.figure}</span>
            <span className="ins-record-label">{words.label}</span>
            <span className="ins-record-detail">{words.detail}</span>
          </li>
        );
      })}
    </ul>
  );
}
