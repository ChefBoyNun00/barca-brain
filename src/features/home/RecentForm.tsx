"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { matchSides } from "../matches/sides";
import { describeMatch, getMatchOutcome } from "./season-story";

const RECENT_COUNT = 5;

/** The last five results inside the season card: the opponent's crest over the score, oldest first. */
export function RecentForm({ matches }: { matches: SeasonMatch[] }) {
  const t = useT();
  const language = useLanguage();
  const played = matches.filter((match) => getMatchOutcome(match) !== null).slice(-RECENT_COUNT);
  if (played.length === 0) return null;
  const names = { barca: t("common.barca"), tbd: t("common.tbd") };

  return (
    <section className="sc-part" data-part="form">
      <div className="sc-head">
        <h2 className="sc-label">{t("table.form")}</h2>
        <Link href="/matches" className="ov-more">
          {t("nav.matches")}
          <Icon name="arrow" />
        </Link>
      </div>
      <ol className="sc-form">
        {played.map((match) => {
          const { opponent, score } = matchSides(match, language, names);
          return (
            <li key={match.id}>
              <Link href={`/matches/${match.id}`} className="sc-result" aria-label={describeMatch(match, language)}>
                {opponent.logoUrl ? (
                  <Image src={opponent.logoUrl} alt="" width={28} height={28} unoptimized />
                ) : (
                  <span className="ov-crest-blank" />
                )}
                <span className="ov-chip" data-outcome={getMatchOutcome(match)}>
                  {score}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
