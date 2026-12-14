"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { Countdown } from "../home/Countdown";
import {
  displayCompetition,
  displayRound,
  formatKickoff,
  formatMatchDate,
  isKickoffTimeKnown,
} from "../home/format";
import { describeMatch, getMatchOutcome } from "../home/season-story";
import { kickoffTime, matchSides, type Side } from "./sides";

function Team({ team }: { team: Side }) {
  return (
    <span className="gl-team">
      {team.logoUrl && <Image src={team.logoUrl} alt="" width={72} height={72} unoptimized />}
      <span dir="auto">{team.name}</span>
    </span>
  );
}

type NextMatchesProps = {
  /** The match being played or next up; after the last game, the latest result. */
  featured: SeasonMatch;
  after: SeasonMatch[];
  now: Date;
};

/** The top of the Matches page: the next match as one big card, and the three after it. */
export function NextMatches({ featured, after, now }: NextMatchesProps) {
  const t = useT();
  const language = useLanguage();
  const names = { barca: t("common.barca"), tbd: t("common.tbd") };
  const { left, right, score } = matchSides(featured, language, names);
  const over = getMatchOutcome(featured) !== null;
  const countdown =
    featured.status === "scheduled" &&
    isKickoffTimeKnown(featured.kickoffAt) &&
    featured.kickoffAt.getTime() > now.getTime();

  return (
    <div className="gl-top">
      <article className="gl gl-hero" aria-label={describeMatch(featured, language)}>
        <p className="gl-kicker">{t(
            featured.status === "live" ? "room.kicker" : over ? "ticker.label" : "home.nextMatch",
          )}</p>
        <p className="gl-hero-head">
          <span>
            {[
              displayCompetition(featured.competition, language),
              displayRound(featured.round, language),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="gl-chip">{t(featured.isHome ? "match.home" : "match.away")}</span>
        </p>
        <div className="gl-hero-teams">
          <Team team={left} />
          <span className="gl-hero-mark">
            {score ?? kickoffTime(featured.kickoffAt, language) ?? t("common.vs")}
          </span>
          <Team team={right} />
        </div>
        <p className="gl-hero-when">{formatKickoff(featured.kickoffAt, language)}</p>
        {countdown && <Countdown kickoffAt={featured.kickoffAt} serverNow={now} />}
        <div className="gl-actions">
          <Link href={`/matches/${featured.id}`} className="gl-button" data-primary>
            <Icon name="ticket" />
            {t("match.room")}
          </Link>
          {/* A file download, not a page: a plain link, so Next never prefetches it. */}
          <a href="/calendar.ics" className="gl-button">
            <Icon name="calendar" />
            {t("footer.calendar")}
          </a>
        </div>
      </article>

      {after.length > 0 && (
        <ul className="gl-after">
          {after.map((match) => {
            const { opponent } = matchSides(match, language, names);
            return (
              <li key={match.id}>
                <Link
                  href={`/matches/${match.id}`}
                  className="gl gl-soon"
                  aria-label={describeMatch(match, language)}
                >
                  {opponent.logoUrl && (
                    <Image src={opponent.logoUrl} alt="" width={36} height={36} unoptimized />
                  )}
                  <strong dir="auto">{opponent.name}</strong>
                  <span>{formatMatchDate(match.kickoffAt, language)}</span>
                  <span>{t(match.isHome ? "match.home" : "match.away")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
