"use client";

import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon } from "@/components/Icon";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { Reveal } from "../insights/brain/Scroll";
import { FixtureGround } from "../matches/Fixture";
import { kickoffTime, matchSides } from "../matches/sides";
import { displayCompetition, formatMatchDate } from "./format";
import { describeMatch } from "./season-story";
import "./upcoming.css";

/**
 * What comes after the next match: one small poster per match, half the club's cloth and half the
 * opponent's colours. A strip to swipe on a phone, one row on a wide screen. Each opens its match.
 */
export function UpcomingMatches({ matches }: { matches: SeasonMatch[] }) {
  const t = useT();
  const language = useLanguage();
  if (matches.length === 0) return null;
  const names = { barca: t("common.barca"), tbd: t("common.tbd") };

  return (
    <Reveal className="up" labelledBy="home-upcoming">
      <div className="ov-wrap up-head">
        <h2 id="home-upcoming" className="ov-title">
          {t("dossier.next.title")}
        </h2>
        <Link href="/matches" className="ov-more">
          {t("nav.matches")}
          <Icon name="arrow" />
        </Link>
      </div>
      <ol className="up-strip">
        {matches.map((match, index) => {
          const { opponent } = matchSides(match, language, names);
          return (
            <li key={match.id} className="up-item" style={{ "--i": index } as CSSProperties}>
              <Link href={`/matches/${match.id}`} className="up-card" aria-label={describeMatch(match, language)}>
                <FixtureGround isHome={match.isHome} crestUrl={opponent.logoUrl} />
                <span className="up-competition">{displayCompetition(match.competition, language)}</span>
                {opponent.logoUrl ? (
                  <Image src={opponent.logoUrl} alt="" width={64} height={64} unoptimized className="up-crest" />
                ) : (
                  // A cup opponent from a lower division can arrive without a crest: its initial on a plain shield.
                  <span className="up-crest up-shield" aria-hidden="true">
                    {match.opponent ? opponent.name.charAt(0) : "?"}
                  </span>
                )}
                <bdi className="up-name">{opponent.name}</bdi>
                <span className="up-when">
                  <b>{formatMatchDate(match.kickoffAt, language)}</b>
                  <span>
                    {t(match.isHome ? "match.home" : "match.away")} ·{" "}
                    {kickoffTime(match.kickoffAt, language) ?? t("time.tbc")}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </Reveal>
  );
}
