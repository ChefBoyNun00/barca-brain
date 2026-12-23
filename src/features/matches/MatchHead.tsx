"use client";

import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { formatScore } from "@/i18n/numbers";
import { displayCompetition, displayRound, formatMatchDate } from "../home/format";
import { getMatchOutcome } from "../home/season-story";
import { Fixture } from "./Fixture";
import { OutcomeBadge } from "./OutcomeBadge";
import { kickoffTime, matchSides } from "./sides";

/** The top of a match's own page: the two teams and the score, large, over the foot of the photo. */
export function MatchHead({ match }: { match: SeasonMatch }) {
  const t = useT();
  const language = useLanguage();
  const { left, right, score } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });
  const hasHalfTime = match.halfTimeFor !== null && match.halfTimeAgainst !== null;
  const [leftHalf, rightHalf] = match.isHome
    ? [match.halfTimeFor, match.halfTimeAgainst]
    : [match.halfTimeAgainst, match.halfTimeFor];

  return (
    <div className="ov-card ov-match mh">
      <p className="mh-top">
        <b>{displayCompetition(match.competition, language)}</b>
        <span>{displayRound(match.round, language)}</span>
        <span>{t(match.isHome ? "match.home" : "match.away")}</span>
      </p>
      <Fixture
        left={left}
        right={right}
        isHome={match.isHome}
        mark={score ?? kickoffTime(match.kickoffAt, language) ?? t("common.vs")}
        under={
          <>
            <OutcomeBadge outcome={getMatchOutcome(match)} />
            {formatMatchDate(match.kickoffAt, language)}
          </>
        }
      />
      {hasHalfTime && (
        <p className="mh-half">
          {t("match.halfTime", { score: formatScore(language, leftHalf, rightHalf) })}
        </p>
      )}
    </div>
  );
}
