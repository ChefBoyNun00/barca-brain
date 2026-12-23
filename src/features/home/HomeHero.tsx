import Image from "next/image";
import type { ReactNode } from "react";
import { BACKDROPS } from "@/config/moments";
import type { HomeStanding, SeasonMatch } from "@/domain/home";
import { T } from "@/i18n/language";
import { formatSeason } from "./format";
import { HeadlineLine } from "./HeadlineLine";
import { MatchdayBanner } from "./MatchdayBanner";
import type { MatchdayState } from "./matchday";
import { buildHeadlineParts, type SeasonSummary } from "./season-story";

type HomeHeroProps = {
  season: number;
  matches: SeasonMatch[];
  summary: SeasonSummary;
  standing: HomeStanding | null;
  matchday: MatchdayState;
  now: Date;
  /** The next match: under the headline on a phone, beside it on a wide screen. */
  children?: ReactNode;
};

/**
 * The top of home, and the one loud thing on it: a full house under the lights, where Barça stand
 * in one line, and the next match. Everything below it is quiet.
 */
export function HomeHero({ season, matches, summary, standing, matchday, now, children }: HomeHeroProps) {
  // The first line says where Barça stand; the season card under it carries the numbers.
  const [title] = buildHeadlineParts(summary, standing);

  return (
    <>
      {/* A full-width strip above the hero. Inside the hero it became a block beside the title. */}
      <MatchdayBanner state={matchday} now={now} />
      <section className="home-hero">
        {/* Decorative: the title says it all. */}
        <Image className="home-hero-photo" src={BACKDROPS.home.hero.src} alt="" fill priority sizes="(max-width: 899px) 200vw, 100vw" />
        <div className="ov-wrap home-hero-inner">
          <header>
            <h1 className="home-hero-title">
              {title && <HeadlineLine k={title.key} vars={title.vars} competition={title.competition} />}
            </h1>
            <p className="home-hero-season">
              <T
                k="hero.kicker"
                vars={{ season: formatSeason(season), played: summary.played, total: matches.length }}
              />
            </p>
          </header>
          {children}
        </div>
      </section>
    </>
  );
}
