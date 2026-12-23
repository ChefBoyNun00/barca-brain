import type { HomeStanding, SeasonMatch } from "@/domain/home";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { CountUp } from "./CountUp";
import { HeadlineLine } from "./HeadlineLine";
import { RecentForm } from "./RecentForm";
import type { SeasonSummary } from "./season-story";

type Figure = { label: TextKey; value: number; ordinalSuffix?: boolean };

type SeasonCardProps = {
  matches: SeasonMatch[];
  summary: SeasonSummary;
  standing: HomeStanding | null;
};

/** The season so far in one row: the league, every competition, and the last five results. The goals
 * have a place of their own under it (SeasonGoals.tsx). */
export function SeasonCard({ matches, summary, standing }: SeasonCardProps) {
  // League position and points come from the league table; wins, draws and defeats count
  // every competition. They sit in two labelled groups so "17 wins" never seems to sit beside
  // "39 points" as if they came from the same games.
  const league: Figure[] = standing
    ? [
        { label: "hero.position", value: standing.rank, ordinalSuffix: true },
        { label: "hero.points", value: standing.points },
      ]
    : [];
  const all: Figure[] = [
    { label: "hero.wins", value: summary.wins },
    { label: "hero.draws", value: summary.draws },
    { label: "hero.defeats", value: summary.losses },
  ];

  return (
    <div className="ov-card sc">
      {standing && (
        <section className="sc-part" data-part="league">
          <h2 className="sc-label">
            <HeadlineLine k="hero.group.league" vars={{}} competition={standing.competition} />
          </h2>
          <Figures figures={league} />
        </section>
      )}
      <section className="sc-part" data-part="all">
        <h2 className="sc-label">
          <T k="hero.group.all" />
        </h2>
        <Figures figures={all} />
      </section>
      <RecentForm matches={matches} />
    </div>
  );
}

function Figures({ figures }: { figures: Figure[] }) {
  return (
    <dl className="sc-figures">
      {figures.map(({ label, value, ordinalSuffix }) => (
        <div key={label} className="sc-figure">
          <dt className="sc-name">
            <T k={label} />
          </dt>
          <dd className="sc-value">
            <CountUp value={value} ordinalSuffix={ordinalSuffix} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
