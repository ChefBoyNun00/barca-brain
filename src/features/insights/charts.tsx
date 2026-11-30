// The Insights page's charts. Plain HTML and CSS, so labels stay crisp at any width. Each mark
// shows its numbers on hover or keyboard focus, and the match-by-match chart has a table view.
// Time runs the way the visitor reads: oldest on the left in English, on the right in Hebrew.
// Colour: Barça blue for the team, garnet for the opponent (checked for colour-blind separation);
// a legend names both, so identity never rests on colour alone.

import type { CSSProperties } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { OutcomeLetter, Score, Team } from "./Localized";
import type { CoachProfile, ReportedMatch, TeamStyle } from "./tactics";

const fixed = (value: number, places: number) => value.toFixed(places);
const outcomeOf = (m: ReportedMatch) => (m.goalsFor > m.goalsAgainst ? "W" : m.goalsFor < m.goalsAgainst ? "L" : "D");

function Legend({ team, opponent }: { team: TextKey; opponent: TextKey }) {
  return (
    <p className="ins-legend">
      <span data-series="for">
        <T k={team} />
      </span>
      <span data-series="against">
        <T k={opponent} />
      </span>
    </p>
  );
}

function MatchName({ match }: { match: ReportedMatch }) {
  return (
    <strong className="ins-tip-title">
      <Team name={match.opponent} /> <Score goalsFor={match.goalsFor} goalsAgainst={match.goalsAgainst} />
    </strong>
  );
}

/** xG created and allowed, one pair of bars per match, oldest first. */
export function XgByMatchChart({ matches }: { matches: ReportedMatch[] }) {
  const shown = matches.filter((m) => m.report.team.xg !== null && m.report.opponent.xg !== null);
  if (shown.length === 0) return null;
  const max = Math.max(...shown.flatMap((m) => [m.report.team.xg ?? 0, m.report.opponent.xg ?? 0]), 1);
  return (
    <figure className="ins-chart">
      <figcaption className="ins-chart-head">
        <span className="ins-h3">
          <T k="tac.xgByMatch.title" />
        </span>
        <span className="ins-chart-note">
          <T k="tac.xgByMatch.note" />
        </span>
      </figcaption>
      <Legend team="tac.legend.team" opponent="tac.legend.opponent" />
      <div className="ins-bars" style={{ "--count": shown.length } as CSSProperties}>
        {shown.map((m) => (
          <div key={m.id} className="ins-bar-group" tabIndex={0}>
            <div className="ins-bar-pair">
              <span data-series="for" style={{ height: `${((m.report.team.xg ?? 0) / max) * 100}%` }} />
              <span data-series="against" style={{ height: `${((m.report.opponent.xg ?? 0) / max) * 100}%` }} />
            </div>
            <span className="ins-bar-label" data-outcome={outcomeOf(m)}>
              <OutcomeLetter outcome={outcomeOf(m)} />
            </span>
            <span className="ins-tip" role="tooltip">
              <MatchName match={m} />
              <T
                k="tac.xgByMatch.point"
                vars={{
                  for: fixed(m.report.team.xg ?? 0, 2),
                  against: fixed(m.report.opponent.xg ?? 0, 2),
                  possession: m.report.team.possession ?? "–",
                }}
              />
            </span>
          </div>
        ))}
      </div>
      <details className="ins-table-toggle">
        <summary>
          <T k="tac.showTable" />
        </summary>
        <table className="ins-table">
          <thead>
            <tr>
              <th scope="col">
                <T k="tac.col.match" />
              </th>
              <th scope="col">
                <T k="tac.col.result" />
              </th>
              <th scope="col">
                <T k="tac.col.formation" />
              </th>
              <th scope="col">xG</th>
              <th scope="col">
                <T k="tac.col.xgAgainst" />
              </th>
              <th scope="col">
                <T k="tac.col.possession" />
              </th>
            </tr>
          </thead>
          <tbody>
            {matches.map((m) => (
              <tr key={m.id}>
                <th scope="row">
                  <Team name={m.opponent} />
                </th>
                <td>
                  <Score goalsFor={m.goalsFor} goalsAgainst={m.goalsAgainst} />
                </td>
                <td dir="ltr">{m.report.formation ?? "–"}</td>
                <td>{m.report.team.xg === null ? "–" : fixed(m.report.team.xg, 2)}</td>
                <td>{m.report.opponent.xg === null ? "–" : fixed(m.report.opponent.xg, 2)}</td>
                <td>{m.report.team.possession === null ? "–" : `${m.report.team.possession}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Goals scored and conceded in each 15-minute spell. */
export function GoalTimingChart({ timing, matches }: { timing: NonNullable<TeamStyle["goalTiming"]>; matches: number }) {
  const max = Math.max(...timing.flatMap((bucket) => [bucket.scored, bucket.conceded]), 1);
  return (
    <figure className="ins-chart">
      <figcaption className="ins-chart-head">
        <span className="ins-h3">
          <T k="tac.timing.title" />
        </span>
        <span className="ins-chart-note">
          <T k="tac.timing.note" vars={{ count: matches }} />
        </span>
      </figcaption>
      <Legend team="tac.timing.scored" opponent="tac.timing.conceded" />
      <div className="ins-bars ins-bars-wide" style={{ "--count": timing.length } as CSSProperties}>
        {timing.map((bucket) => (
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
                k="tac.timing.point"
                vars={{ from: bucket.from, to: bucket.to, scored: bucket.scored, conceded: bucket.conceded }}
              />
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/** Who was on top in each 15-minute spell: up for the team, down for the opponent. */
export function MomentumChart({ momentum, buckets }: { momentum: number[]; buckets: readonly (readonly [number, number])[] }) {
  const max = Math.max(...momentum.map(Math.abs), 1);
  return (
    <figure className="ins-chart">
      <figcaption className="ins-chart-head">
        <span className="ins-h3">
          <T k="tac.momentum.title" />
        </span>
        <span className="ins-chart-note">
          <T k="tac.momentum.note" />
        </span>
      </figcaption>
      {/* When the opponent was never on top, the lower half would only be empty space. */}
      <div
        className="ins-momentum"
        data-two-sided={momentum.some((value) => value < 0) || undefined}
        style={{ "--count": momentum.length } as CSSProperties}
      >
        {momentum.map((value, index) => (
          <div key={index} className="ins-momentum-col" tabIndex={0}>
            <span className="ins-momentum-up">
              {value > 0 && <span data-series="for" style={{ height: `${(value / max) * 100}%` }} />}
            </span>
            <span className="ins-momentum-down">
              {value < 0 && <span data-series="against" style={{ height: `${(-value / max) * 100}%` }} />}
            </span>
            <span className="ins-bar-label">
              {buckets[index]?.[0]}–{buckets[index]?.[1]}′
            </span>
            <span className="ins-tip" role="tooltip">
              <T k={value >= 0 ? "tac.momentum.on" : "tac.momentum.off"} vars={{ value: Math.abs(value) }} />
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/** One row per match: when the changes came (dot size = how many at once) and the score then. */
export function SubstitutionTimeline({ timeline }: { timeline: CoachProfile["timeline"] }) {
  if (timeline.length === 0) return null;
  return (
    <figure className="ins-chart">
      <figcaption className="ins-chart-head">
        <span className="ins-h3">
          <T k="tac.subs.timelineTitle" />
        </span>
        <span className="ins-chart-note">
          <T k="tac.subs.timelineNote" />
        </span>
      </figcaption>
      <p className="ins-legend">
        <span className="sub-key" data-state="leading">
          <T k="tac.subs.leading" />
        </span>
        <span className="sub-key" data-state="level">
          <T k="tac.subs.level" />
        </span>
        <span className="sub-key" data-state="trailing">
          <T k="tac.subs.trailing" />
        </span>
      </p>
      <div className="sub-timeline">
        <div className="sub-row sub-axis-row" aria-hidden="true">
          <span />
          <span className="sub-axis">
            {[0, 15, 30, 45, 60, 75, 90].map((minute) => (
              <span key={minute} style={{ insetInlineStart: `${(minute / 95) * 100}%` }}>
                {minute}′
              </span>
            ))}
          </span>
        </div>
        {timeline.map((row) => (
          <div key={row.id} className="sub-row">
            <span className="sub-name">
              <Team name={row.opponent} />
            </span>
            <span className="sub-track">
              <span className="sub-half" aria-hidden="true" />
              {row.changes.map((change) => (
                <span
                  key={change.minute}
                  className="sub-dot"
                  data-state={change.state}
                  tabIndex={0}
                  style={
                    {
                      insetInlineStart: `${(Math.min(change.minute, 95) / 95) * 100}%`,
                      "--size": `${0.5 + change.count * 0.22}rem`,
                    } as CSSProperties
                  }
                >
                  <span className="ins-tip" role="tooltip">
                    <T k="tac.subs.point" vars={{ minute: change.minute, count: change.count }} />{" "}
                    <T k={`tac.subs.${change.state}`} />
                  </span>
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}
