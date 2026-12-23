import { LEAGUE_MATCHES } from "@/config/football";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import { T } from "@/i18n/language";
import type { TextKey } from "@/i18n/dictionary";
import { formatSigned } from "@/i18n/numbers";
import { getLastPlayedIndex, getNextMatchIndex } from "../home/season-story";
import { SeasonSelectionProvider } from "../home/season-selection";
import { WovenSeason } from "../home/WovenSeason";
import { buildSeasonNumbers, projectPoints, type Record3 } from "./season-stats";
import { Standout } from "./Standout";
import "./season-numbers.css";

/** The anchor the old /stats address now lands on (/table#numbers). */
export const SEASON_NUMBERS_ID = "numbers";

type Figure = { label: TextKey; value: string | number };

function Figures({ items }: { items: Figure[] }) {
  return (
    <dl className="sn-figures">
      {items.map(({ label, value }) => (
        <div key={label}>
          <dd>{value}</dd>
          <dt>
            <T k={label} />
          </dt>
        </div>
      ))}
    </dl>
  );
}

function RecordBar({ label, record }: { label: TextKey; record: Record3 }) {
  const total = Math.max(record.played, 1);
  const parts = [
    { key: "W", count: record.wins },
    { key: "D", count: record.draws },
    { key: "L", count: record.losses },
  ];
  return (
    <div className="split">
      <p className="split-label">
        <T k={label} />
        {/* Three separate pieces, so wins come first in either reading direction, like the bar. */}
        <span className="split-record">
          <span>{record.wins}</span>-<span>{record.draws}</span>-<span>{record.losses}</span>
        </span>
      </p>
      <span id={`record-${label}`} className="sr-only">
        <T
          k="stats.recordAria"
          vars={{ wins: record.wins, draws: record.draws, losses: record.losses }}
        />
      </span>
      <div className="split-bar" role="img" aria-labelledby={`record-${label}`}>
        {parts.map(({ key, count }) => (
          <span key={key} data-part={key} style={{ flexGrow: count / total }}>
            {count > 0 && <span aria-hidden="true">{count}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The team's season worked out from its results: record, goals, runs, standout matches and the
 * woven shirt. Lives under the league table (it used to be its own /stats page).
 * Shows nothing before the first match is played: the table above already has its own empty state.
 */
export function SeasonInNumbers({ matches, barca }: { matches: SeasonMatch[]; barca: LeagueRow | null }) {
  const numbers = buildSeasonNumbers(matches);
  if (numbers.played === 0) return null;

  const difference = numbers.goalsFor - numbers.goalsAgainst;
  const pace = barca?.played ? projectPoints(barca.points, barca.played, LEAGUE_MATCHES) : null;
  const halves = numbers.firstHalfGoals + numbers.secondHalfGoals;
  const standout = [
    { label: "stats.biggestWin" as const, match: numbers.biggestWin },
    { label: "stats.heaviestDefeat" as const, match: numbers.heaviestDefeat },
    { label: "stats.highestScoring" as const, match: numbers.highestScoring },
  ].filter(
    (item, index, all) =>
      item.match !== null && all.findIndex((other) => other.match?.id === item.match?.id) === index,
  );
  const lastPlayedIndex = getLastPlayedIndex(matches);

  return (
    <div className="ov-wrap sn">
      <section id={SEASON_NUMBERS_ID} aria-labelledby="numbers-title" className="ov-col">
        <header>
          <h2 id="numbers-title" className="sn-title">
            <T k="stats.title" />
          </h2>
          <p className="sn-note">
            <T k="stats.note" />
          </p>
        </header>

        <div className="ov-card">
          <Figures
            items={[
              { label: "stats.played", value: numbers.played },
              { label: "stats.wins", value: numbers.wins },
              { label: "stats.draws", value: numbers.draws },
              { label: "stats.defeats", value: numbers.losses },
              { label: "stats.goalsFor", value: numbers.goalsFor },
              { label: "stats.goalsAgainst", value: numbers.goalsAgainst },
              { label: "stats.difference", value: formatSigned(difference) },
              { label: "stats.cleanSheets", value: numbers.cleanSheets },
            ]}
          />
        </div>

        {pace !== null && (
          <p className="ov-card sn-pace">
            <span>
              <T k="stats.pace" />
            </span>
            <b>{pace}</b>
            <span>
              <T k="stats.paceNote" vars={{ matches: LEAGUE_MATCHES }} />
            </span>
          </p>
        )}

        <div className="ov-grid sn-grid">
          <div className="ov-card">
            <h3 className="ov-title">
              <T k="stats.venue" />
            </h3>
            <RecordBar label="stats.home" record={numbers.home} />
            <RecordBar label="stats.away" record={numbers.away} />
          </div>
          {numbers.halfTimeKnown > 0 && halves > 0 && (
            <div className="ov-card">
              <h3 className="ov-title">
                <T k="stats.halves" />
              </h3>
              <div className="sn-halves">
                <div style={{ flexGrow: numbers.firstHalfGoals }}>
                  <strong>{numbers.firstHalfGoals}</strong>
                  <T k="stats.firstHalf" />
                </div>
                <div style={{ flexGrow: numbers.secondHalfGoals }}>
                  <strong>{numbers.secondHalfGoals}</strong>
                  <T k="stats.secondHalf" />
                </div>
              </div>
              <p className="sn-note">
                <T k="stats.halvesNote" vars={{ count: numbers.halfTimeKnown }} />
              </p>
            </div>
          )}
        </div>

        <div className="ov-card">
          <h3 className="ov-title">
            <T k="stats.runs" />
          </h3>
          <Figures
            items={[
              { label: "stats.longestWinning", value: numbers.longestWinning },
              { label: "stats.longestUnbeaten", value: numbers.longestUnbeaten },
              { label: "stats.currentUnbeaten", value: numbers.currentUnbeaten },
            ]}
          />
        </div>
      </section>

      {standout.length > 0 && (
        <section aria-labelledby="standout-title">
          <h2 id="standout-title" className="sn-title">
            <T k="stats.standout" />
          </h2>
          <div className="sn-standouts">
            {standout.map(({ label, match }) => match && <Standout key={label} label={label} match={match} />)}
          </div>
        </section>
      )}

      {/* The whole season as one woven shirt. */}
      <section aria-labelledby="woven">
        <h2 id="woven" className="sn-title">
          <T k="stats.woven" />
        </h2>
        <div className="ov-card">
          <SeasonSelectionProvider initialIndex={Math.max(lastPlayedIndex, 0)}>
            <WovenSeason
              matches={matches}
              lastPlayedIndex={lastPlayedIndex}
              nextIndex={getNextMatchIndex(matches, new Date())}
            />
          </SeasonSelectionProvider>
        </div>
      </section>
    </div>
  );
}
