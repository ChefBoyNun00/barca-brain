// The season as a heart monitor: every Barça match is one beat. A win jumps up by the goals Barça
// scored, a defeat drops down by the goals they conceded, a draw is a small flutter. Pure geometry
// and counting here; Heartbeat.tsx draws it.

import type { CompetitionResult } from "@/domain/brain";
import { recordOf, teamMatches, type Outcome } from "./profile";

/** One match, ready to send to the browser (dates as ISO text). */
export type Beat = {
  id: string;
  kickoffAt: string;
  opponent: string;
  logoUrl: string | null;
  goalsFor: number;
  goalsAgainst: number;
  outcome: Outcome;
};

export type Season = { beats: Beat[]; won: number; drawn: number; lost: number; goals: number };

/** Every match of Barça's season in the competitions we cover, oldest first. */
export function seasonOf(results: CompetitionResult[], barcaId: string): Season {
  const competitions = [...new Set(results.map((r) => r.competitionId))];
  const matches = competitions
    .flatMap((id) => teamMatches(results, barcaId, id))
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const record = recordOf(matches);
  return {
    beats: matches.map((m) => ({
      id: m.id,
      kickoffAt: m.kickoffAt.toISOString(),
      opponent: m.opponent.name,
      logoUrl: m.opponent.logoUrl,
      goalsFor: m.goalsFor,
      goalsAgainst: m.goalsAgainst,
      outcome: m.outcome,
    })),
    won: record.won,
    drawn: record.drawn,
    lost: record.lost,
    goals: record.goalsFor,
  };
}

/** The box the line is drawn in, in SVG units. */
export const MONITOR = { width: 1000, height: 220, baseline: 130, tail: 40 } as const;

const UP_MAX = 110;
const DOWN_MAX = 70;
/** Goals at which a beat reaches full height. */
const FULL_AT = 6;

/** How far a beat leaves the baseline: up is positive. Wins are never smaller than draws. */
export function beatHeight(beat: Pick<Beat, "outcome" | "goalsFor" | "goalsAgainst">): number {
  if (beat.outcome === "W") return 45 + (UP_MAX - 45) * Math.min(1, beat.goalsFor / FULL_AT);
  if (beat.outcome === "L") return -(30 + (DOWN_MAX - 30) * Math.min(1, beat.goalsAgainst / FULL_AT));
  return 22;
}

export type BeatPoint = { x: number; y: number };

/** The monitor line through every beat, and where each beat peaks. */
export function heartbeatPath(beats: Pick<Beat, "outcome" | "goalsFor" | "goalsAgainst">[]): { d: string; peaks: BeatPoint[]; end: BeatPoint } {
  const { width, baseline, tail } = MONITOR;
  const step = beats.length === 0 ? 0 : (width - tail) / beats.length;
  const peaks: BeatPoint[] = [];
  const parts = [`M0 ${baseline}`];
  beats.forEach((beat, index) => {
    const x = step * (index + 0.5);
    const h = beatHeight(beat);
    const w = Math.min(step * 0.42, 12);
    const y = baseline - h;
    // A small lead-in wave, the spike, the overshoot the other way, then flat again.
    parts.push(
      `L${(x - w * 1.6).toFixed(1)} ${baseline}`,
      `L${(x - w).toFixed(1)} ${(baseline - Math.sign(h) * 7).toFixed(1)}`,
      `L${(x - w * 0.55).toFixed(1)} ${baseline}`,
      `L${x.toFixed(1)} ${y.toFixed(1)}`,
      `L${(x + w * 0.55).toFixed(1)} ${(baseline + h * 0.28).toFixed(1)}`,
      `L${(x + w).toFixed(1)} ${baseline}`,
    );
    peaks.push({ x, y });
  });
  parts.push(`L${width} ${baseline}`);
  return { d: parts.join(" "), peaks, end: { x: width, y: baseline } };
}
