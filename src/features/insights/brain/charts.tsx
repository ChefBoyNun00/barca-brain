// The dossier's pictures: radar, league map, title race, halves, margins and the game-plan pitch.
// Server components drawing plain SVG and HTML. Every picture has its numbers in words beside it
// or in a list for screen readers, so colour and position are never the only carrier.

import type { CSSProperties, ReactNode } from "react";
import { T } from "@/i18n/language";
import type { TextKey } from "@/i18n/dictionary";
import { Crest } from "../Face";
import { Team } from "../Localized";
import type { FieldTeam, MarginKey, RaceLine, RadarAxis } from "./dossier";
import { MetricName, RankText } from "./Words";

const at = (value: number) => ({ "--i": value }) as CSSProperties;

/* ---------- Radar ---------- */

const RADIUS = 100;
const CENTRE = 150;
/** Last place still shows as a small sliver, so the shape never collapses into the middle. */
const FLOOR = 0.08;

const spoke = (index: number, of: number, reach: number) => {
  const angle = (index / of) * Math.PI * 2 - Math.PI / 2;
  return { x: CENTRE + Math.cos(angle) * RADIUS * reach, y: CENTRE + Math.sin(angle) * RADIUS * reach };
};

const ring = (of: number, reach: number) =>
  Array.from({ length: of }, (_, i) => spoke(i, of, reach))
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

export function Radar({ axes }: { axes: RadarAxis[] }) {
  const of = axes.length;
  const shape = axes
    .map((axis, i) => spoke(i, of, FLOOR + axis.score * (1 - FLOOR)))
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  return (
    <figure className="dz-radar">
      {/* Left to right in both languages: a radar has no reading direction to mirror. */}
      <div className="dz-radar-plot" dir="ltr">
        <svg viewBox="0 0 300 300" aria-hidden="true">
          {[0.25, 0.75, 1].map((reach) => (
            <polygon key={reach} className="dz-web" points={ring(of, reach)} />
          ))}
          <polygon className="dz-web-middle" points={ring(of, FLOOR + 0.5 * (1 - FLOOR))} />
          {axes.map((axis, i) => {
            const end = spoke(i, of, 1);
            return <line key={axis.metric} className="dz-web" x1={CENTRE} y1={CENTRE} x2={end.x} y2={end.y} />;
          })}
          <g className="dz-radar-shape">
            <polygon points={shape} />
            {axes.map((axis, i) => {
              const p = spoke(i, of, FLOOR + axis.score * (1 - FLOOR));
              return <circle key={axis.metric} cx={p.x} cy={p.y} r={4} />;
            })}
          </g>
        </svg>
        {axes.map((axis, i) => {
          const p = spoke(i, of, 1.3);
          return (
            <span key={axis.metric} className="dz-axis" style={{ left: `${p.x / 3}%`, top: `${p.y / 3}%` }} aria-hidden="true">
              <b>
                <T k={`dossier.radar.${axis.metric}` as TextKey} />
              </b>
              <small data-low={axis.score < 0.75 ? "" : undefined}>
                <T k="dossier.place" vars={{ rank: axis.rank }} />
              </small>
            </span>
          );
        })}
      </div>
      <figcaption className="dz-legend">
        <span data-mark="barca">
          <T k="brain.side.barca" />
        </span>
        <span data-mark="middle">
          <T k="dossier.identity.middle" />
        </span>
      </figcaption>
      <ul className="sr-only">
        {axes.map((axis) => (
          <li key={axis.metric}>
            <MetricName metric={axis.metric} />: <RankText rank={axis} />
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* ---------- League map: goals scored against goals let in ---------- */

/** Keeps crests inside the plot: the extremes sit this far from the edges, in percent. */
const PAD = 9;

export function LeagueMap({ teams, average }: { teams: FieldTeam[]; average: number }) {
  const scored = teams.map((t) => t.scored);
  const conceded = teams.map((t) => t.conceded);
  const place = (value: number, values: number[]) => {
    const low = Math.min(...values);
    const span = Math.max(...values) - low || 1;
    return PAD + ((value - low) / span) * (100 - PAD * 2);
  };
  // Fewer let in is higher up.
  const height = (value: number) => 100 - place(value, conceded);
  return (
    <figure className="dz-map">
      <div className="dz-map-plot" aria-hidden="true">
        <span className="dz-map-cross" data-way="up" style={{ insetInlineStart: `${place(average, scored)}%` }} />
        <span className="dz-map-cross" data-way="across" style={{ bottom: `${height(average)}%` }} />
        <span className="dz-map-corner">
          <T k="dossier.map.best" />
        </span>
        {teams.map((team, i) => (
          <span
            key={team.teamId}
            className="dz-dot"
            data-barca={team.isBarca ? "" : undefined}
            title={team.name}
            style={{ insetInlineStart: `${place(team.scored, scored)}%`, bottom: `${height(team.conceded)}%`, ...at(i) }}
          >
            <Crest url={team.logoUrl} size={team.isBarca ? 44 : 26} fit />
          </span>
        ))}
      </div>
      <p className="dz-map-axis" data-axis="x" aria-hidden="true">
        <T k="dossier.map.x" />
      </p>
      <p className="dz-map-axis" data-axis="y" aria-hidden="true">
        <T k="dossier.map.y" />
      </p>
      <ul className="sr-only">
        {teams.map((team) => (
          <li key={team.teamId}>
            <Team name={team.name} />: <T k="dossier.map.line" vars={{ scored: team.scored.toFixed(1), conceded: team.conceded.toFixed(1) }} />
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* ---------- Title race ---------- */

const RACE_W = 320;
const RACE_H = 180;

export function TitleRace({ lines }: { lines: RaceLine[] }) {
  const matches = Math.max(...lines.map((line) => line.points.length));
  const top = Math.max(...lines.map((line) => line.points.at(-1) ?? 0));
  const x = (match: number) => (match / matches) * RACE_W;
  const y = (points: number) => RACE_H - (points / (top || 1)) * (RACE_H - 8) - 2;
  const ordered = [...lines].sort((a, b) => (b.points.at(-1) ?? 0) - (a.points.at(-1) ?? 0));
  // Barça is drawn last, so their line sits on top of the others.
  const drawn = [...lines].sort((a, b) => Number(a.isBarca) - Number(b.isBarca));
  return (
    <figure className="dz-race">
      <svg className="dz-race-plot" viewBox={`0 0 ${RACE_W} ${RACE_H}`} preserveAspectRatio="none" aria-hidden="true">
        {[0.25, 0.5, 0.75, 1].map((share) => (
          <line key={share} className="dz-race-grid" x1={0} x2={RACE_W} y1={y(top * share)} y2={y(top * share)} />
        ))}
        {drawn.map((line) => (
          <polyline
            key={line.teamId}
            className="dz-race-line"
            data-barca={line.isBarca ? "" : undefined}
            data-second={line.teamId === ordered.find((l) => !l.isBarca)?.teamId ? "" : undefined}
            pathLength={1}
            points={[`${x(0)},${y(0)}`, ...line.points.map((p, i) => `${x(i + 1)},${y(p)}`)].join(" ")}
          />
        ))}
      </svg>
      <ol className="dz-race-key">
        {ordered.map((line) => (
          <li key={line.teamId} data-barca={line.isBarca ? "" : undefined} data-second={line.teamId === ordered.find((l) => !l.isBarca)?.teamId ? "" : undefined}>
            <Crest url={line.logoUrl} size={24} fit />
            <Team name={line.name} />
            <b>
              <T k="dossier.points" vars={{ points: line.points.at(-1) ?? 0 }} />
            </b>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/* ---------- Barça against the league average, by half ---------- */

export function HalfBars({ title, rows }: { title: ReactNode; rows: { label: TextKey; barca: number; league: number }[] }) {
  const most = Math.max(...rows.flatMap((r) => [r.barca, r.league]), 0.1);
  return (
    <div className="dz-halfbars">
      <h4>{title}</h4>
      <dl>
        {rows.map((row) => (
          <div key={row.label} className="dz-halfrow">
            <dt>
              <T k={row.label} />
            </dt>
            <dd>
              <span className="dz-bar" data-who="barca" style={{ "--to": row.barca / most } as CSSProperties}>
                <i />
                <b dir="ltr">{row.barca.toFixed(1)}</b>
                <span className="sr-only">
                  <T k="brain.side.barca" />
                </span>
              </span>
              <span className="dz-bar" data-who="league" style={{ "--to": row.league / most } as CSSProperties}>
                <i />
                <b dir="ltr">{row.league.toFixed(1)}</b>
                <span className="sr-only">
                  <T k="dossier.league.average" />
                </span>
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ---------- Margins of victory and defeat ---------- */

const MARGIN_ORDER: MarginKey[] = ["winBig", "winTwo", "winOne", "draw", "lossOne", "lossBig"];

export function Margins({ margins }: { margins: Record<MarginKey, number> }) {
  const most = Math.max(...Object.values(margins), 1);
  return (
    <ol className="dz-margins">
      {MARGIN_ORDER.map((key, i) => (
        <li key={key} data-kind={key.startsWith("win") ? "win" : key === "draw" ? "draw" : "loss"} style={{ "--to": margins[key] / most, ...at(i) } as CSSProperties}>
          <b dir="ltr">{margins[key]}</b>
          <span className="dz-column">
            <i />
          </span>
          <span className="dz-margin-name">
            <T k={`dossier.margin.${key}` as TextKey} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ---------- The game plan on a pitch ---------- */

/** A 4-2-3-1 pushed up the pitch, attacking upwards: [x, y] on a 68 × 100 field. No names: this
 * is the shape, not a line-up. The second number of a pair is where the player starts. */
const SHAPE: [x: number, y: number, from: number][] = [
  [34, 82, 93],
  [8, 52, 74], [25, 55, 80], [43, 55, 80], [60, 52, 74],
  [25, 43, 66], [43, 43, 66],
  [11, 24, 48], [34, 30, 55], [57, 24, 48],
  [34, 14, 36],
];

export function PitchPlan() {
  return (
    <figure className="dz-pitch">
      <svg viewBox="0 0 68 100" aria-hidden="true">
        <rect className="dz-grass" x={0} y={0} width={68} height={100} rx={2} />
        <g className="dz-chalk">
          <rect x={2} y={2} width={64} height={96} />
          <line x1={2} x2={66} y1={50} y2={50} />
          <circle cx={34} cy={50} r={8} />
          <rect x={17} y={2} width={34} height={14} />
          <rect x={17} y={84} width={34} height={14} />
        </g>
        <rect className="dz-zone" data-zone="press" x={2} y={2} width={64} height={28} />
        <rect className="dz-zone" data-zone="space" x={2} y={58} width={64} height={24} />
        <line className="dz-line" x1={4} x2={64} y1={54} y2={54} />
        {SHAPE.map(([x, y, from], i) => (
          <circle key={i} className="dz-man" cx={x} cy={y} r={2.6} style={{ "--drop": `${from - y}px`, ...at(i) } as CSSProperties} />
        ))}
      </svg>
      <figcaption className="dz-legend">
        <span data-mark="press">
          <T k="dossier.game.press" />
        </span>
        <span data-mark="line">
          <T k="dossier.game.line" />
        </span>
        <span data-mark="space">
          <T k="dossier.game.space" />
        </span>
      </figcaption>
    </figure>
  );
}
