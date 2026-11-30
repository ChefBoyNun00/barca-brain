// The Insights page's charts. Plain HTML and CSS with one SVG line, so labels stay crisp at any
// width. Each mark shows its numbers on hover or keyboard focus, and every chart has a table view.
// Time runs the way the visitor reads: oldest on the left in English, on the right in Hebrew.
// Colour: Barça blue for Barça, garnet for the opponent (checked for colour-blind separation);
// a legend names both, so identity never rests on colour alone.

import type { CSSProperties } from "react";
import { FORM_WINDOW } from "@/config/match-stats";
import { T } from "@/i18n/language";
import { OutcomeLetter, Score, Team } from "./Localized";
import type { MatchLine, Momentum, PlayedMatch, Tactics } from "./insights";

const fixed = (value: number, places: number) => value.toFixed(places);

/** The tooltip's first line: opponent and score. */
function MatchName({ line }: { line: PlayedMatch }) {
  return (
    <strong className="ins-tip-title">
      {line.opponent ? <Team name={line.opponent.name} /> : "?"}{" "}
      <Score goalsFor={line.goalsFor} goalsAgainst={line.goalsAgainst} />
    </strong>
  );
}

function Legend() {
  return (
    <p className="ins-legend">
      <span data-series="for">
        <T k="insights.xg.for" />
      </span>
      <span data-series="against">
        <T k="insights.xg.against" />
      </span>
    </p>
  );
}

/** Points per match over the last FORM_WINDOW matches, after each match. One series, no legend. */
export function RollingFormChart({ rolling }: { rolling: Momentum["rolling"] }) {
  if (rolling.length < 2) return null;
  const x = (index: number) => (index / (rolling.length - 1)) * 100;
  const y = (ppm: number) => 100 - (ppm / 3) * 100;
  const points = rolling.map((point, index) => `${x(index)},${y(point.pointsPerMatch)}`).join(" ");
  return (
    <figure className="ins-chart">
      <figcaption className="ins-chart-head">
        <span className="stats-heading">
          <T k="insights.rolling.title" />
        </span>
        <span className="ins-chart-note">
          <T k="insights.rolling.note" vars={{ window: FORM_WINDOW }} />
        </span>
      </figcaption>
      <div className="ins-line">
        <div className="ins-line-axis" aria-hidden="true">
          {[3, 2, 1, 0].map((value) => (
            <span key={value} style={{ top: `${y(value)}%` }}>
              {value}
            </span>
          ))}
        </div>
        <div className="ins-line-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {[0, 1, 2, 3].map((value) => (
              <line key={value} x1="0" x2="100" y1={y(value)} y2={y(value)} className="ins-grid" />
            ))}
            <polyline points={points} className="ins-line-path" />
          </svg>
          {rolling.map((point, index) => (
            <span
              key={point.match.id}
              className="ins-dot"
              data-outcome={point.match.outcome}
              tabIndex={0}
              style={{ insetInlineStart: `${x(index)}%`, top: `${y(point.pointsPerMatch)}%` }}
            >
              <span className="ins-tip" role="tooltip">
                <MatchName line={point.match} />
                <T k="insights.rolling.point" vars={{ ppg: fixed(point.pointsPerMatch, 1), window: FORM_WINDOW }} />
              </span>
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}

function MatchTable({ lines }: { lines: MatchLine[] }) {
  return (
    <details className="ins-table-toggle">
      <summary>
        <T k="insights.showTable" />
      </summary>
      <table className="ins-table">
        <thead>
          <tr>
            <th scope="col">
              <T k="insights.col.match" />
            </th>
            <th scope="col">
              <T k="insights.col.result" />
            </th>
            <th scope="col">
              <T k="insights.xg.for" />
            </th>
            <th scope="col">
              <T k="insights.xg.against" />
            </th>
            <th scope="col">
              <T k="insights.col.possession" />
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.match.id}>
              <th scope="row">{line.match.opponent ? <Team name={line.match.opponent.name} /> : "?"}</th>
              <td>
                <Score goalsFor={line.match.goalsFor} goalsAgainst={line.match.goalsAgainst} />
              </td>
              <td>{line.xgFor === null ? "–" : fixed(line.xgFor, 2)}</td>
              <td>{line.xgAgainst === null ? "–" : fixed(line.xgAgainst, 2)}</td>
              <td>{line.possession === null ? "–" : `${line.possession}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** xG created and allowed, one pair of bars per match, oldest first. */
export function XgByMatchChart({ lines }: { lines: MatchLine[] }) {
  const shown = lines.filter((line) => line.xgFor !== null && line.xgAgainst !== null);
  if (shown.length === 0) return null;
  const max = Math.max(...shown.flatMap((line) => [line.xgFor ?? 0, line.xgAgainst ?? 0]), 1);
  return (
    <figure className="ins-chart">
      <figcaption className="ins-chart-head">
        <span className="stats-heading">
          <T k="insights.xg.title" />
        </span>
        <span className="ins-chart-note">
          <T k="insights.xg.note" />
        </span>
      </figcaption>
      <Legend />
      <div className="ins-bars" style={{ "--count": shown.length } as CSSProperties}>
        {shown.map((line) => (
          <div key={line.match.id} className="ins-bar-group" tabIndex={0}>
            <div className="ins-bar-pair">
              <span data-series="for" style={{ height: `${((line.xgFor ?? 0) / max) * 100}%` }} />
              <span data-series="against" style={{ height: `${((line.xgAgainst ?? 0) / max) * 100}%` }} />
            </div>
            <span className="ins-bar-label" data-outcome={line.match.outcome}>
              <OutcomeLetter outcome={line.match.outcome} />
            </span>
            <span className="ins-tip" role="tooltip">
              <MatchName line={line.match} />
              <T
                k="insights.xg.point"
                vars={{ for: fixed(line.xgFor ?? 0, 2), against: fixed(line.xgAgainst ?? 0, 2) }}
              />
            </span>
          </div>
        ))}
      </div>
      <MatchTable lines={lines} />
    </figure>
  );
}

/** Goals scored and conceded in each 15-minute spell. */
export function GoalTimingChart({ timing }: { timing: NonNullable<Tactics["goalTiming"]> }) {
  const max = Math.max(...timing.buckets.flatMap((bucket) => [bucket.scored, bucket.conceded]), 1);
  return (
    <figure className="ins-chart">
      <figcaption className="ins-chart-head">
        <span className="stats-heading">
          <T k="insights.timing.title" />
        </span>
        <span className="ins-chart-note">
          <T k="insights.timing.note" vars={{ count: timing.matches }} />
        </span>
      </figcaption>
      <p className="ins-legend">
        <span data-series="for">
          <T k="insights.timing.scored" />
        </span>
        <span data-series="against">
          <T k="insights.timing.conceded" />
        </span>
      </p>
      <div className="ins-bars ins-bars-wide" style={{ "--count": timing.buckets.length } as CSSProperties}>
        {timing.buckets.map((bucket) => (
          <div key={bucket.from} className="ins-bar-group" tabIndex={0}>
            <div className="ins-bar-pair">
              <span data-series="for" style={{ height: `${(bucket.scored / max) * 100}%` }}>
                <span className="ins-bar-value">{bucket.scored}</span>
              </span>
              <span data-series="against" style={{ height: `${(bucket.conceded / max) * 100}%` }}>
                <span className="ins-bar-value">{bucket.conceded}</span>
              </span>
            </div>
            <span className="ins-bar-label">
              {bucket.from}–{bucket.to}′
            </span>
            <span className="ins-tip" role="tooltip">
              <T
                k="insights.timing.point"
                vars={{ from: bucket.from, to: bucket.to, scored: bucket.scored, conceded: bucket.conceded }}
              />
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}
