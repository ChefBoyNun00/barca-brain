"use client";

import Image from "next/image";
import Link from "next/link";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { displayCompetition, formatMatchDate } from "../home/format";
import { describeMatch, getMatchOutcome } from "../home/season-story";
import { kickoffTime, matchSides, type Side } from "./sides";
import "./match-row.css";

function Team({ side }: { side: Side }) {
  return (
    <span className="mr-team">
      <bdi className="mr-name">{side.name}</bdi>
      {side.logoUrl ? (
        <Image src={side.logoUrl} alt="" width={28} height={28} unoptimized />
      ) : (
        <span className="ov-crest-blank" />
      )}
    </span>
  );
}

type MatchRowProps = { match: SeasonMatch; isNext: boolean; isTarget: boolean };

/**
 * One match as a row, the way every scores app lists them: team, crest, time or score, crest, team.
 * The home side comes first. The whole row opens the Matchday Room.
 */
export function MatchRow({ match, isNext, isTarget }: MatchRowProps) {
  const t = useT();
  const language = useLanguage();
  const outcome = getMatchOutcome(match);
  const { left, right, score } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });

  return (
    <Link
      id={`match-${match.id}`}
      href={`/matches/${match.id}`}
      className="mr"
      data-next={isNext ? "" : undefined}
      data-target={isTarget ? "" : undefined}
      aria-label={describeMatch(match, language)}
    >
      <span className="mr-when">
        <b>{formatMatchDate(match.kickoffAt, language)}</b>
        {displayCompetition(match.competition, language)}
      </span>
      <Team side={left} />
      <span className={outcome ? "ov-chip mr-mark" : "mr-mark"} data-outcome={outcome ?? undefined}>
        {score ?? kickoffTime(match.kickoffAt, language) ?? t("common.vs")}
      </span>
      <Team side={right} />
    </Link>
  );
}
