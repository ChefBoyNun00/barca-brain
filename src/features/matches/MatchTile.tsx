"use client";

import Image from "next/image";
import Link from "next/link";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { displayCompetition, formatMatchDate } from "../home/format";
import {
  describeMatch,
  describeOutcome,
  getMatchOutcome,
  outcomeLetter,
} from "../home/season-story";
import { kickoffTime, matchSides } from "./sides";

type MatchTileProps = { match: SeasonMatch; isNext: boolean; isTarget: boolean };

/** One match as a small square in the month grid. The whole tile opens the Matchday Room. */
export function MatchTile({ match, isNext, isTarget }: MatchTileProps) {
  const t = useT();
  const language = useLanguage();
  const outcome = getMatchOutcome(match);
  const { left, right, opponent, score } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });

  return (
    <Link
      id={`match-${match.id}`}
      href={`/matches/${match.id}`}
      className="mt"
      data-next={isNext ? "" : undefined}
      data-target={isTarget ? "" : undefined}
      aria-label={describeMatch(match, language)}
    >
      <span className="mt-top">
        <span>{formatMatchDate(match.kickoffAt, language)}</span>
        {outcome ? (
          <span className="mt-badge" data-outcome={outcome} title={describeOutcome(outcome, language)}>
            {outcomeLetter(outcome, language)}
          </span>
        ) : (
          <span className="gl-chip">{t(match.isHome ? "match.home" : "match.away")}</span>
        )}
      </span>
      <span className="mt-teams">
        {left.logoUrl && <Image src={left.logoUrl} alt="" width={30} height={30} unoptimized />}
        <span className="mt-mark">
          {score ?? kickoffTime(match.kickoffAt, language) ?? t("common.vs")}
        </span>
        {right.logoUrl && <Image src={right.logoUrl} alt="" width={30} height={30} unoptimized />}
      </span>
      <span className="mt-name" dir="auto">
        {opponent.name}
      </span>
      <span className="mt-foot">
        {displayCompetition(match.competition, language)}
        {outcome && ` · ${t(match.isHome ? "match.home" : "match.away")}`}
      </span>
    </Link>
  );
}
