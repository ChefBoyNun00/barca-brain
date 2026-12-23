import type { HomeStanding, SeasonMatch } from "@/domain/home";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { CountUp } from "./CountUp";
import { HeadlineLine } from "./HeadlineLine";
import { getLastPlayedIndex, getNextMatchIndex, type SeasonSummary } from "./season-story";
import { SeasonStrip } from "./SeasonStrip";

type Tile = { label: TextKey; value: number; ordinalSuffix?: boolean };

type SeasonCardProps = {
  matches: SeasonMatch[];
  summary: SeasonSummary;
  standing: HomeStanding | null;
  now: Date;
};

/** The season so far on one card: the numbers, then every match as one bar of a strip. */
export function SeasonCard({ matches, summary, standing, now }: SeasonCardProps) {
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
    <div className="ov-card sc">
      <div className="sc-groups">
        {standing && leagueTiles.length > 0 && (
          <section data-group="league">
            <h2 className="sc-label">
              <HeadlineLine k="hero.group.league" vars={{}} competition={standing.competition} />
            </h2>
            <StatTiles tiles={leagueTiles} />
          </section>
        )}
        <section>
          <h2 className="sc-label">
            <T k="hero.group.all" />
          </h2>
          <StatTiles tiles={allTiles} />
        </section>
      </div>
      <SeasonStrip
        matches={matches}
        lastPlayedIndex={getLastPlayedIndex(matches)}
        nextIndex={getNextMatchIndex(matches, now)}
      />
    </div>
  );
}

function StatTiles({ tiles }: { tiles: Tile[] }) {
  return (
    <dl className="sc-tiles">
      {tiles.map(({ label, value, ordinalSuffix }) => (
        <div key={label} className="sc-tile">
          <dd className="sc-value">
            <CountUp value={value} ordinalSuffix={ordinalSuffix} />
          </dd>
          <dt className="sc-name">
            <T k={label} />
          </dt>
        </div>
      ))}
    </dl>
  );
}
