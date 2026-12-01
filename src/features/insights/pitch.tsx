// Drawn pitches for the Insights page: the team's shape, its passing links, its shots, the lanes
// it attacks down, and how high it defends. All in real metres (68 × 105), always with the team
// attacking up the screen, its left on the left. Server components: plain SVG, no script.
// Every mark carries a <title>, so hovering (or a screen reader) gives its numbers.

import type { ReactNode } from "react";
import type { PitchPoint, Shot } from "@/domain/match-stats";
import { T } from "@/i18n/language";
import type { TextKey } from "@/i18n/dictionary";
import type { PassLink, ShapePlayer } from "./tactics";

const W = 68;
const L = 105;
const X = (point: PitchPoint) => point.across * W;
const Y = (point: PitchPoint) => (1 - point.along) * L;

/** The lines of a pitch, for the whole of it or only the half being attacked. */
function Markings({ half }: { half?: boolean }) {
  const box = (top: boolean) => {
    const y = top ? 0 : L;
    const dir = top ? 1 : -1;
    return (
      <g>
        <rect x={(W - 40.32) / 2} y={top ? 0 : L - 16.5} width={40.32} height={16.5} />
        <rect x={(W - 18.32) / 2} y={top ? 0 : L - 5.5} width={18.32} height={5.5} />
        <circle cx={W / 2} cy={y + dir * 11} r={0.35} className="ins-pitch-spot" />
        <path d={`M ${W / 2 - 7.3} ${y + dir * 16.5} A 9.15 9.15 0 0 ${top ? 0 : 1} ${W / 2 + 7.3} ${y + dir * 16.5}`} />
        <rect x={W / 2 - 3.66} y={top ? -1.6 : L} width={7.32} height={1.6} className="ins-pitch-goal" />
      </g>
    );
  };
  return (
    <g className="ins-pitch-lines">
      <rect x={0} y={0} width={W} height={half ? L / 2 : L} />
      <line x1={0} x2={W} y1={L / 2} y2={L / 2} />
      <circle cx={W / 2} cy={L / 2} r={9.15} />
      <circle cx={W / 2} cy={L / 2} r={0.35} className="ins-pitch-spot" />
      {box(true)}
      {!half && box(false)}
    </g>
  );
}

/**
 * A pitch with the team attacking upwards. Screen readers name it from `labelledBy` (the id of the
 * figure's caption, already in the reader's language) or, failing that, from `label`.
 */
export function Pitch({
  children,
  half,
  label,
  labelledBy,
  className,
}: {
  children?: ReactNode;
  half?: boolean;
  label?: string;
  labelledBy?: string;
  className?: string;
}) {
  const height = half ? L / 2 : L;
  return (
    <svg
      viewBox={`-3 -4 ${W + 6} ${height + (half ? 6 : 8)}`}
      className={`ins-pitch ${className ?? ""}`}
      role="img"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x={-3} y={-4} width={W + 6} height={height + (half ? 6 : 8)} className="ins-pitch-grass" />
      <Markings half={half} />
      {children}
      <g className="ins-pitch-direction" aria-hidden="true">
        <path d={`M ${W + 1.6} ${height * 0.62} L ${W + 1.6} ${height * 0.38}`} />
        <path d={`M ${W + 0.6} ${height * 0.41} L ${W + 1.6} ${height * 0.38} L ${W + 2.6} ${height * 0.41}`} />
      </g>
    </svg>
  );
}

/** "Lamine Yamal" → "Yamal"; two players with one surname → "J. García", "E. García". */
export function shortNames(names: string[]): Map<string, string> {
  const last = (name: string) => name.trim().split(/\s+/).at(-1) ?? name;
  const counts = new Map<string, number>();
  for (const name of names) counts.set(last(name), (counts.get(last(name)) ?? 0) + 1);
  return new Map(
    names.map((name) => {
      const parts = name.trim().split(/\s+/);
      const surname = last(name);
      if (parts.length === 1) return [name, name];
      return [name, (counts.get(surname) ?? 0) > 1 ? `${parts[0]?.[0]}. ${surname}` : surname];
    }),
  );
}

/* ---------- Shape and passing ---------- */

/** A name goes above its dot when another player sits just below it, where the name would go. */
function labelAbove(player: ShapePlayer, players: ShapePlayer[]): boolean {
  return players.some((other) => {
    if (other === player) return false;
    const dx = Math.abs(X(other.average) - X(player.average));
    const dy = Y(other.average) - Y(player.average);
    return dx < 9 && dy > 0 && dy < 7.5;
  });
}

/**
 * Where each player really is on the ball (filled dot), where the line-up put him (small ring,
 * joined by a dashed line when the two differ a lot), and the strongest passing links (lines,
 * thicker for more passes).
 */
export function ShapeMap({
  players,
  links,
  labelledBy,
  label,
  bare = false,
}: {
  players: ShapePlayer[];
  links: PassLink[];
  labelledBy?: string;
  label?: string;
  /** Leave the dots and names off: faces are laid on top instead (see ShapeExplorer). */
  bare?: boolean;
}) {
  const names = shortNames(players.map((player) => player.name));
  const byName = new Map(players.map((player) => [player.name, player]));
  const strongest = Math.max(...links.map((link) => link.perMatch), 1);
  return (
    <Pitch labelledBy={labelledBy} label={label} className="ins-pitch-shape">
      <g className="shape-links">
        {links.map((link) => {
          const a = byName.get(link.a);
          const b = byName.get(link.b);
          if (!a || !b) return null;
          const weight = link.perMatch / strongest;
          return (
            <line
              key={`${link.a}|${link.b}`}
              x1={X(a.average)}
              y1={Y(a.average)}
              x2={X(b.average)}
              y2={Y(b.average)}
              strokeWidth={0.35 + weight * 1.9}
              strokeOpacity={0.25 + weight * 0.55}
            >
              <title>{`${link.a} ↔ ${link.b}: ${link.perMatch}`}</title>
            </line>
          );
        })}
      </g>
      {players.map((player) => {
        const moved = player.shift && player.slot;
        return (
          <g key={player.name} className="shape-player" data-shift={player.shift ?? undefined}>
            <title>{`${player.name}${player.position ? ` (${player.position})` : ""}`}</title>
            {moved && player.slot && (
              <>
                <line
                  x1={X(player.slot)}
                  y1={Y(player.slot)}
                  x2={X(player.average)}
                  y2={Y(player.average)}
                  className="shape-shift"
                />
                <circle cx={X(player.slot)} cy={Y(player.slot)} r={1.3} className="shape-slot" />
              </>
            )}
            {!bare && <circle cx={X(player.average)} cy={Y(player.average)} r={2.5} className="shape-dot" />}
            {!bare && <text
              x={X(player.average)}
              y={Y(player.average) + (labelAbove(player, players) ? -3.6 : 5.4)}
              className="shape-name"
            >
              {names.get(player.name)}
            </text>}
          </g>
        );
      })}
    </Pitch>
  );
}

/**
 * Average positions moved apart just enough that faces laid on them don't cover each other
 * (two midfielders can stand a few metres apart). Distances are in metres, sideways and
 * up-and-down measured separately because a face has its name under it. Display only: the
 * numbers on the page always come from the true averages.
 */
export function spreadPlayers<P extends { average: PitchPoint }>(players: P[], gap = { across: 7, along: 9.5 }): P[] {
  const spots = players.map((player) => ({ x: X(player.average), y: Y(player.average) }));
  for (let round = 0; round < 40; round += 1) {
    let moved = false;
    for (let i = 0; i < spots.length; i += 1) {
      for (let j = i + 1; j < spots.length; j += 1) {
        const a = spots[i];
        const b = spots[j];
        if (!a || !b) continue;
        // In "gap units", where touching faces are exactly 1 apart.
        let dx = (b.x - a.x) / gap.across;
        let dy = (b.y - a.y) / gap.along;
        const distance = Math.hypot(dx, dy);
        if (distance >= 1) continue;
        if (distance < 1e-6) {
          dx = 1;
          dy = 0;
        }
        const push = (1 - distance) / 2 / Math.max(distance, 1e-6);
        const px = (distance < 1e-6 ? 0.5 : dx * push) * gap.across;
        const py = (distance < 1e-6 ? 0 : dy * push) * gap.along;
        a.x -= px;
        a.y -= py;
        b.x += px;
        b.y += py;
        moved = true;
      }
    }
    for (const spot of spots) {
      spot.x = Math.min(Math.max(spot.x, 3), W - 3);
      spot.y = Math.min(Math.max(spot.y, 3), L - 3);
    }
    if (!moved) break;
  }
  return players.map((player, index) => {
    const spot = spots[index];
    return spot ? { ...player, average: { across: spot.x / W, along: 1 - spot.y / L } } : player;
  });
}

/** Where a pitch point sits inside a full <Pitch>, as percentages, to lay HTML on top of it. */
export function pitchPercent(point: PitchPoint): { left: number; top: number } {
  return { left: ((X(point) + 3) / (W + 6)) * 100, top: ((Y(point) + 4) / (L + 8)) * 100 };
}

/**
 * A formation ("4-2-3-1") drawn as dots on a pitch: the keeper, then each line from the back.
 * Only a picture of the numbers, not where the players really stand (ShapeMap shows that).
 */
export function FormationPicture({ formation, label }: { formation: string; label?: string }) {
  const lines = formation
    .split(/[^0-9]+/)
    .map(Number)
    .filter((count) => count > 0 && count <= 6);
  if (lines.length === 0) return null;
  const rowY = (index: number) => L * 0.86 - (index / Math.max(lines.length - 1, 1)) * L * 0.62;
  return (
    <Pitch label={label} className="ins-pitch-formation">
      <circle cx={W / 2} cy={L - 6} r={2.6} className="formation-dot formation-keeper" />
      {lines.map((count, row) =>
        Array.from({ length: count }, (_, index) => (
          <circle key={`${row}-${index}`} cx={(W * (index + 1)) / (count + 1)} cy={rowY(row)} r={2.6} className="formation-dot" />
        )),
      )}
    </Pitch>
  );
}

/* ---------- Shots ---------- */

/** Shots seen from the shooting side, on the half they attack. Bigger = better chance (xG); filled = goal. */
export function ShotMap({ shots, side, labelledBy }: { shots: Shot[]; side: "for" | "against"; labelledBy?: string }) {
  const sorted = [...shots].sort((a, b) => b.xg - a.xg);
  return (
    <Pitch half labelledBy={labelledBy} className="ins-pitch-shots">
      <g data-side={side}>
        {sorted.map((shot, index) => (
          <circle
            key={index}
            cx={X(shot.at)}
            cy={Y(shot.at)}
            r={0.35 + Math.sqrt(shot.xg) * 2.1}
            className="shot"
            data-result={shot.result}
          >
            <title>{`${shot.player} ${shot.minute}′ · xG ${shot.xg.toFixed(2)} · ${shot.result}`}</title>
          </circle>
        ))}
      </g>
    </Pitch>
  );
}

export function ShotLegend({ side }: { side: "for" | "against" }) {
  return (
    <p className="ins-legend ins-shot-legend" data-side={side}>
      <span className="shot-key" data-result="goal">
        <T k="tac.shots.goal" />
      </span>
      <span className="shot-key" data-result="saved">
        <T k="tac.shots.noGoal" />
      </span>
      <span className="shot-key-size">
        <T k="tac.shots.size" />
      </span>
    </p>
  );
}

/* ---------- Lanes ---------- */

/** The final third split into three lanes, each shaded by its share of the team's final-third passes. */
export function LanesMap({ lanes, labelledBy }: { lanes: { left: number; centre: number; right: number }; labelledBy?: string }) {
  const thirdTop = 0;
  const thirdHeight = L / 3;
  const parts = [
    { key: "left", share: lanes.left, x: 0 },
    { key: "centre", share: lanes.centre, x: W / 3 },
    { key: "right", share: lanes.right, x: (W * 2) / 3 },
  ];
  const most = Math.max(lanes.left, lanes.centre, lanes.right, 1);
  return (
    <Pitch half labelledBy={labelledBy} className="ins-pitch-lanes">
      {parts.map((part) => (
        <g key={part.key}>
          <rect
            x={part.x + 0.4}
            y={thirdTop + 0.4}
            width={W / 3 - 0.8}
            height={thirdHeight - 0.8}
            className="lane"
            fillOpacity={0.12 + (part.share / most) * 0.5}
          />
          <path
            d={`M ${part.x + W / 6} ${L / 2 - 4} L ${part.x + W / 6} ${thirdHeight + 6}`}
            className="lane-arrow"
            strokeWidth={0.6 + (part.share / most) * 2.2}
          />
          <text x={part.x + W / 6} y={thirdHeight / 2 + 3} className="lane-share">
            {part.share}%
          </text>
        </g>
      ))}
    </Pitch>
  );
}

/* ---------- Defensive line ---------- */

/**
 * How high the team defends and how compact it is: the centre-backs' average height on the ball,
 * the front three's, and the block between them.
 */
export function BlockMap({ lineHeight, length, labelledBy }: { lineHeight: number; length: number; labelledBy: string }) {
  const lineY = L - lineHeight;
  const frontY = L - (lineHeight + length);
  return (
    <Pitch labelledBy={labelledBy} className="ins-pitch-block">
      <rect x={0} y={frontY} width={W} height={length} className="block-area" />
      <line x1={0} x2={W} y1={lineY} y2={lineY} className="block-line" />
      <line x1={0} x2={W} y1={frontY} y2={frontY} className="block-front" />
      <line x1={W - 6} x2={W - 6} y1={L} y2={lineY} className="block-measure" />
      <text x={W - 7.5} y={(L + lineY) / 2} className="block-label" textAnchor="end">
        {lineHeight} m
      </text>
      <path
        d={`M 3 ${frontY + 0.8} L 3 ${lineY - 0.8} M 1.8 ${frontY + 0.8} L 4.2 ${frontY + 0.8} M 1.8 ${lineY - 0.8} L 4.2 ${lineY - 0.8}`}
        className="block-bracket"
      />
      <text x={6} y={frontY + length / 2 + 1.2} className="block-label">
        {length} m
      </text>
    </Pitch>
  );
}

/* ---------- Explainers ---------- */

/** PPDA as a picture: this many opponent passes, then one Barça defensive action. */
export function PressingPicture({ ppda, label }: { ppda: number; label?: TextKey }) {
  const passes = Math.min(Math.round(ppda), 25);
  return (
    <div className="explainer">
      <div className="explainer-row" dir="ltr" aria-hidden="true">
        {Array.from({ length: passes }, (_, index) => (
          <span key={index} className="explainer-pass" />
        ))}
        <svg viewBox="0 0 20 20" className="explainer-win" aria-hidden="true">
          <circle cx="10" cy="10" r="9.5" />
          <path d="M6.5 10.5 L9 13 L13.5 7.5" />
        </svg>
      </div>
      {label && (
        <p className="explainer-caption">
          <T k={label} vars={{ ppda }} />
        </p>
      )}
    </div>
  );
}

/** Field tilt as a picture: the opponent's half, and whose passes fill it. */
export function TiltPicture({ share, label }: { share: number; label?: TextKey }) {
  return (
    <div className="explainer">
      <svg viewBox="0 0 105 40" className="tilt-pitch" aria-hidden="true">
        <rect x="0.5" y="0.5" width="104" height="39" className="tilt-outline" />
        <rect x="52.5" y="0.5" width={(52 * share) / 100} height="39" className="tilt-team" />
        <rect x={52.5 + (52 * share) / 100} y="0.5" width={52 - (52 * share) / 100} height="39" className="tilt-opponent" />
        <line x1="52.5" x2="52.5" y1="0" y2="40" className="tilt-outline" />
        <circle cx="52.5" cy="20" r="7" className="tilt-outline" />
        <path d="M 16 20 L 36 20 M 31 15 L 36 20 L 31 25" className="tilt-arrow" />
      </svg>
      {label && (
        <p className="explainer-caption">
          <T k={label} vars={{ share, other: 100 - share }} />
        </p>
      )}
    </div>
  );
}
