"use client";

import Image from "next/image";
import Link from "next/link";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { matchSides } from "../matches/sides";
import { HomeCard } from "./HomeCard";
import { describeMatch, getMatchOutcome } from "./season-story";

const RECENT_COUNT = 5;

/** The last five results as score chips over the opponent's crest, oldest first, like FotMob. */
export function RecentForm({ matches }: { matches: SeasonMatch[] }) {
  const t = useT();
  const language = useLanguage();
  const played = matches.filter((match) => getMatchOutcome(match) !== null).slice(-RECENT_COUNT);
  if (played.length === 0) return null;
  const names = { barca: t("common.barca"), tbd: t("common.tbd") };

  return (
    <HomeCard id="ov-form" title={t("table.form")} more={{ href: "/matches", label: "nav.matches" }}>
      <ol className="ov-form">
        {played.map((match) => {
          const { opponent, score } = matchSides(match, language, names);
          return (
            <li key={match.id}>
              <Link
                href={`/matches/${match.id}`}
                className="ov-form-item"
                aria-label={describeMatch(match, language)}
              >
                <span className="ov-chip" data-outcome={getMatchOutcome(match)}>
                  {score}
                </span>
                {opponent.logoUrl ? (
                  <Image src={opponent.logoUrl} alt="" width={28} height={28} unoptimized />
                ) : (
                  <span className="ov-crest-blank" />
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </HomeCard>
  );
}
