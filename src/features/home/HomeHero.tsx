import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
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

type Tile = { label: TextKey; value: number; suffix?: string; ordinalSuffix?: boolean };

type HomeHeroProps = {
  season: number;
  summary: SeasonSummary;
  total: number;
  standing: HomeStanding | null;
  matchday: MatchdayState;
  now: Date;
};

/** The first thing you see: where Barça stand, in big numbers that count up. */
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

  return (
    <header className="hero" data-matchday={matchday.kind !== "none"}>
      {/* The stadium sits under a dark wash, so white text keeps its contrast over any part of it. */}
      <Image
        className="hero-stadium"
        src={STADIUM_PHOTO.src}
        alt=""
        fill
        priority
        sizes="100vw"
      />
      <div aria-hidden="true" className="hero-stripes" />
      <MatchdayBanner state={matchday} now={now} />
      <div className="page-gutter hero-inner">
        <div className="hero-top">
          <Image src={BARCA_CREST_URL} alt="FC Barcelona" width={64} height={64} unoptimized />
          <p className="hero-kicker">
            <T
              k="hero.kicker"
              vars={{ season: formatSeason(season), played: summary.played, total }}
            />
          </p>
        </div>
        <h1 className="hero-title">
          {buildHeadlineParts(summary, standing).map(({ key, vars, competition }, index) => (
            <span key={key} className={index === 0 ? "block" : "block hero-hot"}>
              <HeadlineLine k={key} vars={vars} competition={competition} />
            </span>
          ))}
        </h1>
        <div className="hero-stat-groups">
          {standing && leagueTiles.length > 0 && (
            <section className="hero-stat-group">
              <h2 className="hero-stat-group-label">
                <HeadlineLine k="hero.group.league" vars={{}} competition={standing.competition} />
              </h2>
              <StatTiles tiles={leagueTiles} delayFrom={0} />
            </section>
          )}
          <section className="hero-stat-group">
            <h2 className="hero-stat-group-label">
              <T k="hero.group.all" />
            </h2>
            <StatTiles tiles={allTiles} delayFrom={leagueTiles.length} />
          </section>
        </div>
        <Link href="/club" className="hero-story">
          <T k="hero.story" />
          <Icon name="arrow" className="icon icon-flip" />
        </Link>
      </div>
    </header>
  );
}

function StatTiles({ tiles, delayFrom }: { tiles: Tile[]; delayFrom: number }) {
  return (
    <dl className="hero-stats">
      {tiles.map(({ label, value, suffix, ordinalSuffix }, index) => (
        <div
          key={label}
          className="hero-stat"
          style={{ animationDelay: `${0.25 + (delayFrom + index) * 0.08}s` }}
        >
          <dd className="hero-stat-number">
            <CountUp value={value} suffix={suffix} ordinalSuffix={ordinalSuffix} />
          </dd>
          <dt className="hero-stat-label">
            <T k={label} />
          </dt>
        </div>
      ))}
    </dl>
  );
}
