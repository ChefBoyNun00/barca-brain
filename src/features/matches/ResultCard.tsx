"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { displayCompetition, displayRound, formatMatchDate } from "../home/format";
import { getMatchOutcome } from "../home/season-story";
import { Fixture } from "./Fixture";
import { OutcomeBadge } from "./OutcomeBadge";
import { matchSides } from "./sides";

/**
 * One match with its score: the latest result, or the match being played right now. One tap from
 * its room, so nobody hunts through months for it.
 */
export function ResultCard({ match }: { match: SeasonMatch }) {
  const t = useT();
  const language = useLanguage();
  const isLive = match.status === "live";
  const { left, right, score } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });
  const competition = [displayCompetition(match.competition, language), displayRound(match.round, language)]
    .filter(Boolean)
    .join(" · ");

  return (
    <section aria-labelledby="ov-last" className="ov-card ov-match">
      <div className="ov-head">
        <h2 id="ov-last" className="ov-title">
          {t(isLive ? "room.kicker" : "matches.lastResult")}
        </h2>
        <span className="ov-aside">{competition}</span>
      </div>
      <Fixture
        left={left}
        right={right}
        isHome={match.isHome}
        mark={score ?? t("common.vs")}
        under={
          isLive ? (
            t("matchday.inPlay")
          ) : (
            <>
              <OutcomeBadge outcome={getMatchOutcome(match)} />
              {formatMatchDate(match.kickoffAt, language)}
            </>
          )
        }
      />
      <div className="ov-actions ov-actions-one">
        <Link href={`/matches/${match.id}`} className="ov-btn">
          <Icon name="ticket" />
          {t("match.room")}
        </Link>
      </div>
    </section>
  );
}
