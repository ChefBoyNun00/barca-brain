import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import { STADIUM_PHOTO } from "@/config/photos";
import type { HomeStanding } from "@/domain/home";
import { CountUp } from "./CountUp";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { formatSeason } from "./format";
import { HeadlineLine } from "./HeadlineLine";
import { buildHeadlineParts, type SeasonSummary } from "./season-story";
import { MatchdayBanner } from "./MatchdayBanner";
import type { MatchdayState } from "./matchday";

type Tile = { label: TextKey; value: number; ordinalSuffix?: boolean };

type HomeHeroProps = {
  season: number;
  summary: SeasonSummary;
  total: number;
  standing: HomeStanding | null;
  matchday: MatchdayState;
  now: Date;
};

/**
 * The top of home: the stadium as a short header band with the crest and the season line, then
 * one card of season numbers. Built like a team page in FotMob or Apple Sports: a clear header,
 * then facts in cards, instead of a poster-sized headline.
 */
export function HomeHero({ season, summary, total, standing, matchday, now }: HomeHeroProps) {
  // League position and points come from the league table; wins, draws, defeats and goals count
  // every competition. They sit in two labelled groups so "17 wins" never seems to sit beside
  // "39 points" as if they came from the same games.
  const leagueTiles: Tile[] = standing
    ? [
        { label: "hero.position", value: standing.rank, ordinalSuffix: true },
        { label: "hero.points", value: standing.points },
      ]
    : [];
  const allTiles: Tile[] = [
    { label: "hero.wins", value: summary.wins },
    { label: "hero.draws", value: summary.draws },
    { label: "hero.defeats", value: summary.losses },
    { label: "hero.goals", value: summary.goalsFor },
  ];
  const headline = buildHeadlineParts(summary, standing);

  return (
    <>
      {/* A band of its own, above the season header: inside it the two squeeze each other on a phone. */}
      <MatchdayBanner state={matchday} now={now} />
      <header className="ov-hero">
        {/* The stadium sits under a dark wash, so white text keeps its contrast over any part of it. */}
        <Image className="ov-hero-photo" src={STADIUM_PHOTO.src} alt="" fill priority sizes="100vw" />
        <div className="ov-wrap ov-hero-inner">
          <Image src={BARCA_CREST_URL} alt="FC Barcelona" width={64} height={64} unoptimized />
          <div className="ov-hero-text">
            <p className="ov-hero-kicker">
              <T
                k="hero.kicker"
                vars={{ season: formatSeason(season), played: summary.played, total }}
              />
            </p>
            {/* The first line is the title; the rest read as a badge under it, not a second sentence. */}
            <h1 className="ov-hero-title">
              {headline.slice(0, 1).map(({ key, vars, competition }) => (
                <HeadlineLine key={key} k={key} vars={vars} competition={competition} />
              ))}
            </h1>
            {headline.slice(1).map(({ key, vars, competition }) => (
              <p key={key} className="ov-hero-badge">
                <HeadlineLine k={key} vars={vars} competition={competition} />
              </p>
            ))}
          </div>
        </div>
      </header>

      <div className="ov-wrap ov-stats-wrap">
        <div className="ov-card ov-stats">
          {standing && leagueTiles.length > 0 && (
            <section className="ov-stats-group" data-group="league">
              <h2 className="ov-stats-label">
                <HeadlineLine k="hero.group.league" vars={{}} competition={standing.competition} />
              </h2>
              <StatTiles tiles={leagueTiles} />
            </section>
          )}
          <section className="ov-stats-group">
            <h2 className="ov-stats-label">
              <T k="hero.group.all" />
            </h2>
            <StatTiles tiles={allTiles} />
          </section>
        </div>
      </div>
    </>
  );
}

function StatTiles({ tiles }: { tiles: Tile[] }) {
  return (
    <dl className="ov-stats-row">
      {tiles.map(({ label, value, ordinalSuffix }) => (
        <div key={label} className="ov-stat">
          <dd className="ov-stat-value">
            <CountUp value={value} ordinalSuffix={ordinalSuffix} />
          </dd>
          <dt className="ov-stat-label">
            <T k={label} />
          </dt>
        </div>
      ))}
    </dl>
  );
}
