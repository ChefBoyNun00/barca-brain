"use client";

import Link from "next/link";
import type { SeasonMatch } from "@/domain/home";
import type { TextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { displayCompetition, displayRound, formatMatchDate } from "../home/format";
import { describeMatch, getMatchOutcome } from "../home/season-story";
import { Fixture } from "../matches/Fixture";
import { OutcomeBadge } from "../matches/OutcomeBadge";
import { matchSides } from "../matches/sides";

/** One match that stands out this season. The whole card opens its room. */
export function Standout({ label, match }: { label: TextKey; match: SeasonMatch }) {
  const t = useT();
  const language = useLanguage();
  const { left, right, score } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });
  const competition = [displayCompetition(match.competition, language), displayRound(match.round, language)]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link
      href={`/matches/${match.id}`}
      className="ov-card ov-match sn-standout"
      aria-label={`${t(label)}. ${describeMatch(match, language)}`}
    >
      <h3 className="sn-standout-label">{t(label)}</h3>
      <p className="sn-standout-meta">{competition}</p>
      <Fixture
        left={left}
        right={right}
        isHome={match.isHome}
        mark={score ?? t("common.vs")}
        under={
          <>
            <OutcomeBadge outcome={getMatchOutcome(match)} />
            {formatMatchDate(match.kickoffAt, language)}
          </>
        }
      />
    </Link>
  );
}
