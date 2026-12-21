"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useEffect, useState } from "react";
import { PhotoBackdrop } from "@/components/PhotoBackdrop";
import { BACKDROPS } from "@/config/moments";
import { AlertsButton } from "../alerts/AlertsButton";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { kickoffTime, matchSides, type Side } from "../matches/sides";
import { displayCompetition, displayRound, formatMatchDate, getCountdownParts } from "./format";

function Team({ side }: { side: Side }) {
  return (
    <div className="ov-side">
      {side.logoUrl ? (
        <Image src={side.logoUrl} alt="" width={56} height={56} unoptimized />
      ) : (
        <span className="ov-crest-blank" />
      )}
      <bdi className="ov-side-name">{side.name}</bdi>
    </div>
  );
}

/** "6 days 1 hrs 54 min", ticking once a minute. Starts from the server's time so the first paint matches. */
function TimeLeft({ kickoffAt, serverNow }: { kickoffAt: Date; serverNow: Date }) {
  const t = useT();
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  if (kickoffAt.getTime() <= now.getTime()) return null;
  const { days, hours, minutes } = getCountdownParts(kickoffAt, now);
  const parts = [
    { value: days, label: t("countdown.days") },
    { value: hours, label: t("countdown.hours") },
    { value: minutes, label: t("countdown.minutes") },
  ];
  return (
    <p className="ov-left" aria-hidden="true">
      {parts.map(({ value, label }) => (
        <span key={label}>
          <b>{value}</b> {label}
        </span>
      ))}
    </p>
  );
}

/** The next match the way the big apps show it: crest, time, crest, then what you can do. */
export function NextMatchCard({ match, now }: { match: SeasonMatch; now: Date }) {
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
    <section aria-labelledby="ov-next" className="ov-card ov-next">
      <div className="ov-next-photo">
        <PhotoBackdrop moment={BACKDROPS.home.poster} />
      </div>
      <div className="ov-head">
        <h2 id="ov-next" className="ov-title">
          {t("home.nextMatch")}
        </h2>
        <span className="ov-aside">{competition}</span>
      </div>
      <div className="ov-fixture">
        <Team side={left} />
        <div className="ov-fixture-mid">
          <span className="ov-time">{kickoffTime(match.kickoffAt, language) ?? t("common.vs")}</span>
          <span className="ov-date">{formatMatchDate(match.kickoffAt, language)}</span>
        </div>
        <Team side={right} />
      </div>
      <TimeLeft kickoffAt={match.kickoffAt} serverNow={now} />
      <div className="ov-actions">
        <Link href={`/matches/${match.id}`} className="ov-btn" data-primary>
          <Icon name="ticket" />
          {t("match.room")}
        </Link>
        {/* A file download, not a page: a plain link, so Next never prefetches it. */}
        <a href="/calendar.ics" className="ov-btn">
          <Icon name="calendar" />
          {t("footer.calendar")}
        </a>
      </div>
      <AlertsButton />
    </section>
  );
}
