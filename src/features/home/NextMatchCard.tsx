"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useEffect, useState } from "react";
import { AlertsButton } from "../alerts/AlertsButton";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { Fixture } from "../matches/Fixture";
import { kickoffTime, matchSides } from "../matches/sides";
import { displayCompetition, displayRound, formatMatchDate, getCountdownParts, isKickoffTimeKnown } from "./format";

/** "6 days 1 hrs 54 min", with the seconds too where asked. Starts from the server's time so the first
 * paint matches. */
function TimeLeft({ kickoffAt, serverNow, seconds: ticks }: { kickoffAt: Date; serverNow: Date; seconds: boolean }) {
  const t = useT();
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), ticks ? 1000 : 30_000);
    return () => clearInterval(timer);
  }, [ticks]);
  // A kick-off still to be confirmed is stored as midnight: counting down to that would be a lie.
  if (!isKickoffTimeKnown(kickoffAt) || kickoffAt.getTime() <= now.getTime()) return null;
  const { days, hours, minutes, seconds } = getCountdownParts(kickoffAt, now);
  const parts = [
    { value: days, label: t("countdown.days") },
    { value: hours, label: t("countdown.hours") },
    { value: minutes, label: t("countdown.minutes") },
    ...(ticks ? [{ value: seconds, label: t("countdown.seconds") }] : []),
  ];
  return (
    <p className="ov-left" aria-hidden="true">
      {parts.map(({ value, label }) => (
        <span key={label}>
          {/* Keyed on the value, so the number moves each time it changes. */}
          <b key={value}>{value}</b> {label}
        </span>
      ))}
    </p>
  );
}

type NextMatchCardProps = {
  match: SeasonMatch;
  now: Date;
  /** A plain card, for home, where the stadium photo behind it is picture enough. */
  plain?: boolean;
};

/** The next match the way the big apps show it: crest, time, crest, then what you can do. */
export function NextMatchCard({ match, now, plain = false }: NextMatchCardProps) {
  const t = useT();
  const language = useLanguage();
  const { left, right } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });
  const competition = [
    displayCompetition(match.competition, language),
    displayRound(match.round, language),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section aria-labelledby="ov-next" className="ov-card ov-match">
      <div className="ov-head">
        <h2 id="ov-next" className="ov-title">
          {t("home.nextMatch")}
        </h2>
        <span className="ov-aside">{competition}</span>
      </div>
      <Fixture
        left={left}
        right={right}
        isHome={match.isHome}
        mark={kickoffTime(match.kickoffAt, language) ?? t("common.vs")}
        under={formatMatchDate(match.kickoffAt, language)}
        ground={!plain}
      />
      <TimeLeft kickoffAt={match.kickoffAt} serverNow={now} seconds={plain} />
      <div className="ov-actions">
        <Link href={`/matches/${match.id}`} className="ov-btn" data-primary>
          <Icon name="ticket" />
          {t("match.room")}
        </Link>
        {/* A file download, not a page: a plain link, so Next never prefetches it. */}
        <a href="/calendar.ics" className="ov-btn ov-btn-icon" aria-label={t("footer.calendar")} title={t("footer.calendar")}>
          <Icon name="calendar" />
        </a>
      </div>
      <AlertsButton />
    </section>
  );
}
