// The analysis behind the broadcast Insights page: what the next match is worth in the table, the
// one-on-one battles on each flank, who is in and out of form, who is finishing above or below
// their chances, and how a team concedes. Pure functions over the match reports, so every number
// on the page can be tested without a database.

import {
  FINISHING_MIN_GAP,
  FINISHING_MIN_SHOTS,
  FINISHING_SHOWN,
  FORM_BEFORE_MIN_APPS,
  FORM_COLD_MAX_RATING,
  FORM_HOT_MIN_RATING,
  FORM_PLAYERS_SHOWN,
  FORM_RATING_MIN_MINUTES,
  FORM_RATING_SWING,
  FORM_RECENT_MIN_APPS,
  FORM_WINDOW,
  GOAL_TIME_BUCKETS,
  STAKES_MAX_GAP,
  TREND_SAME_SHARE,
} from "@/config/match-stats";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import type { PlayerMatch, Shot } from "@/domain/match-stats";
import { mean, round } from "./insights";
import { SITUATION_GROUP, type PlayerProfile, type Position, type ReportedMatch, type SituationKey } from "./tactics";

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/* ---------- What the next match is worth ---------- */

export type Stakes = {
  usRank: number;
  themRank: number;
  usPoints: number;
  themPoints: number;
  /** Barça's points minus theirs after each result. Negative = behind them. */
  ifWin: number;
  ifDraw: number;
  ifLoss: number;
};

/** For a league match against a team in the table: where the gap between the two goes after each result. */
export function buildStakes(next: SeasonMatch | null, table: LeagueRow[]): Stakes | null {
  if (!next?.isLeague || !next.opponent) return null;
  const opponentId = next.opponent.id;
  const us = table.find((row) => row.isBarca);
  const them = table.find((row) => row.teamId === opponentId);
  if (!us || !them) return null;
  const gap = us.points - them.points;
  // 43 points clear after a win, 37 after a defeat: when the teams are this far apart the result
  // moves nothing between them, so the strip would only fill space.
  if (Math.abs(gap) > STAKES_MAX_GAP) return null;
  return {
    usRank: us.rank,
    themRank: them.rank,
    usPoints: us.points,
    themPoints: them.points,
    ifWin: gap + 3,
    ifDraw: gap,
    ifLoss: gap - 3,
  };
}

/* ---------- Battles on the pitch ---------- */

export type Flank = "right" | "left" | "centre";

/**
 * Who faces whom. Barça's right winger runs at the opponent's left-back (their left is our right),
 * the left winger at their right-back, the striker at their centre-backs.
 */
const MATCH_UPS: { flank: Flank; ours: Position[]; theirs: Position[] }[] = [
  { flank: "right", ours: ["RW", "RM"], theirs: ["LB", "LM"] },
  { flank: "centre", ours: ["ST", "AM"], theirs: ["CB"] },
  { flank: "left", ours: ["LW", "LM"], theirs: ["RB", "RM"] },
];

export type Battle = { flank: Flank; ours: PlayerProfile; theirs: PlayerProfile };

/** The regular in each set of positions: the most minutes there, by his usual position. */
function regular(players: PlayerProfile[], positions: Position[]): PlayerProfile | null {
  // Positions are tried in order, so a full-back beats a wide midfielder for the left-back job.
  for (const position of positions) {
    const found = players.filter((p) => p.position === position).sort((a, b) => b.minutes - a.minutes)[0];
    if (found) return found;
  }
  return null;
}

export function buildBattles(ours: PlayerProfile[], theirs: PlayerProfile[]): Battle[] {
  return MATCH_UPS.flatMap(({ flank, ours: ourPositions, theirs: theirPositions }) => {
    const attacker = regular(ours, ourPositions);
    const defender = regular(theirs, theirPositions);
    return attacker && defender ? [{ flank, ours: attacker, theirs: defender }] : [];
  });
}

/* ---------- Who's hot, who's not ---------- */

export type FormSwing = {
  id: string;
  name: string;
  /** Average FotMob match rating before the last FORM_WINDOW matches, and in them. */
  before: number;
  recent: number;
  change: number;
  recentApps: number;
  recentGoals: number;
  recentAssists: number;
};

/**
 * Average FotMob ratings in the last FORM_WINDOW matches against every match before them. Only
 * matches where the player played FORM_RATING_MIN_MINUTES count: a five-minute cameo's rating
 * says little. A rise counts only when the new average is good (a player going from 6.4 to 6.8
 * is not on fire), a fall only when it is poor (8.7 to 8.0 is still excellent).
 */
export function buildFormSwings(matches: ReportedMatch[]): { rising: FormSwing[]; falling: FormSwing[] } {
  const ordered = [...matches].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const recentIds = new Set(ordered.slice(-FORM_WINDOW).map((m) => m.id));
  const byPlayer = new Map<string, { name: string; recent: PlayerMatch[]; before: PlayerMatch[] }>();
  for (const m of ordered) {
    for (const player of m.report.players ?? []) {
      const entry = byPlayer.get(player.id) ?? { name: player.name, recent: [], before: [] };
      (recentIds.has(m.id) ? entry.recent : entry.before).push(player);
      byPlayer.set(player.id, entry);
    }
  }
  const rated = (apps: PlayerMatch[]) =>
    apps.filter((a): a is PlayerMatch & { rating: number } => a.rating !== null && a.minutes >= FORM_RATING_MIN_MINUTES);

  const swings = [...byPlayer.entries()].flatMap(([id, entry]) => {
    const recent = rated(entry.recent);
    const before = rated(entry.before);
    if (recent.length < FORM_RECENT_MIN_APPS || before.length < FORM_BEFORE_MIN_APPS) return [];
    const recentRating = mean(recent.map((a) => a.rating)) ?? 0;
    const beforeRating = mean(before.map((a) => a.rating)) ?? 0;
    return [
      {
        id,
        name: entry.name,
        before: round(beforeRating, 2) ?? 0,
        recent: round(recentRating, 2) ?? 0,
        change: round(recentRating - beforeRating, 2) ?? 0,
        recentApps: entry.recent.length,
        recentGoals: sum(entry.recent.map((a) => a.goals)),
        recentAssists: sum(entry.recent.map((a) => a.assists)),
      },
    ];
  });
  return {
    rising: swings
      .filter((s) => s.change >= FORM_RATING_SWING && s.recent >= FORM_HOT_MIN_RATING)
      .sort((a, b) => b.change - a.change)
      .slice(0, FORM_PLAYERS_SHOWN),
    falling: swings
      .filter((s) => s.change <= -FORM_RATING_SWING && s.recent < FORM_COLD_MAX_RATING)
      .sort((a, b) => a.change - b.change)
      .slice(0, FORM_PLAYERS_SHOWN),
  };
}

/* ---------- Finishing: above or below the chances ---------- */

export type Finisher = { name: string; goals: number; xg: number; gap: number; shots: number };

/** Season goals against the xG of the player's shots. xG and goals both include penalties. */
export function buildFinishing(matches: ReportedMatch[]): { above: Finisher[]; below: Finisher[] } {
  const byPlayer = new Map<string, Finisher>();
  for (const m of matches) {
    for (const player of m.report.players ?? []) {
      const entry = byPlayer.get(player.id) ?? { name: player.name, goals: 0, xg: 0, gap: 0, shots: 0 };
      entry.goals += player.goals;
      entry.xg += player.xg;
      entry.shots += player.shots;
      byPlayer.set(player.id, entry);
    }
  }
  const finishers = [...byPlayer.values()]
    .filter((f) => f.shots >= FINISHING_MIN_SHOTS)
    .map((f) => ({ ...f, xg: round(f.xg, 1) ?? 0, gap: round(f.goals - f.xg, 1) ?? 0 }));
  return {
    above: finishers
      .filter((f) => f.gap >= FINISHING_MIN_GAP)
      .sort((a, b) => b.gap - a.gap)
      .slice(0, FINISHING_SHOWN),
    below: finishers
      .filter((f) => f.gap <= -FINISHING_MIN_GAP)
      .sort((a, b) => a.gap - b.gap)
      .slice(0, FINISHING_SHOWN),
  };
}

/* ---------- How a team concedes ---------- */

export type Spell = { from: number; to: number; conceded: number };

export type Conceding = {
  matches: number;
  conceded: number;
  /** Matches without conceding. */
  cleanSheets: number;
  /** Per match. */
  shotsAgainst: number | null;
  xgAgainst: number | null;
  bigChancesAgainst: number | null;
  /** Total xG of the chances allowed, from the match totals (the same source as the per-match figure). */
  xgAgainstTotal: number | null;
  /** Average quality of a chance allowed. */
  xgPerShot: number | null;
  /** Goals conceded from shots, by how the chance came. Own goals are not shots: see `otherGoals`. */
  goalsBy: Record<SituationKey, number>;
  /** Conceded goals with no shot behind them (own goals) or none recorded. */
  otherGoals: number;
  /** Every shot allowed, for the map. */
  shots: Shot[];
  /** Goals conceded in each 15-minute spell; stoppage time counts in the spell before it. */
  spells: Spell[] | null;
  /** The spell with the most goals conceded, when it stands out (more than any other). */
  worstSpell: Spell | null;
};

const perMatch = (values: (number | null)[]) => mean(values.filter((v): v is number => v !== null));

export function buildConceding(matches: ReportedMatch[]): Conceding {
  const withShots = matches.filter((m) => m.report.shots !== null);
  const shots = withShots.flatMap((m) => (m.report.shots ?? []).filter((shot) => !shot.forTeam));
  const goalsBy: Record<SituationKey, number> = { "open-play": 0, "fast-break": 0, "set-piece": 0, penalty: 0 };
  for (const shot of shots) if (shot.result === "goal") goalsBy[SITUATION_GROUP[shot.situation]] += 1;
  const concededInShotMatches = sum(withShots.map((m) => m.goalsAgainst));

  const timed = matches.filter((m) => m.report.goals !== null);
  const spells: Spell[] = GOAL_TIME_BUCKETS.map(([from, to]) => ({ from, to, conceded: 0 }));
  for (const m of timed) {
    for (const goal of m.report.goals ?? []) {
      if (goal.forTeam) continue;
      const index = GOAL_TIME_BUCKETS.findIndex(([from, to]) => goal.minute >= from && goal.minute <= to);
      const spell = spells[index === -1 ? (goal.minute < 1 ? 0 : spells.length - 1) : index];
      if (spell) spell.conceded += 1;
    }
  }
  const sortedSpells = [...spells].sort((a, b) => b.conceded - a.conceded);
  const top = sortedSpells[0];
  const second = sortedSpells[1];
  const xgValues = matches.map((m) => m.report.opponent.xg);
  const xgTotal = xgValues.every((v) => v !== null) ? sum(xgValues as number[]) : null;
  const shotCounts = matches.map((m) => m.report.opponent.shots);

  return {
    matches: matches.length,
    conceded: sum(matches.map((m) => m.goalsAgainst)),
    cleanSheets: matches.filter((m) => m.goalsAgainst === 0).length,
    shotsAgainst: round(perMatch(shotCounts), 1),
    xgAgainst: round(perMatch(xgValues), 2),
    bigChancesAgainst: round(perMatch(matches.map((m) => m.report.opponent.bigChances)), 1),
    xgAgainstTotal: xgTotal === null ? null : round(xgTotal, 1),
    xgPerShot:
      xgTotal !== null && shotCounts.every((v) => v !== null) && sum(shotCounts as number[]) > 0
        ? round(xgTotal / sum(shotCounts as number[]), 2)
        : null,
    goalsBy,
    otherGoals: Math.max(0, concededInShotMatches - sum(Object.values(goalsBy))),
    shots,
    spells: timed.length > 0 ? spells : null,
    worstSpell: top && second && top.conceded > second.conceded && top.conceded >= 2 ? top : null,
  };
}

/* ---------- Team form: the last few matches against the rest ---------- */

export type Trend = { key: "points" | "goalsFor" | "goalsAgainst" | "xgFor" | "xgAgainst"; before: number; recent: number; better: boolean | null };

/** Last FORM_WINDOW matches against the ones before, per match. Lower is better for what is conceded. */
export function buildTrends(
  recent: { pointsPerMatch: number; goalsFor: number; goalsAgainst: number; xgFor: number | null; xgAgainst: number | null },
  before: typeof recent | null,
): Trend[] {
  if (!before) return [];
  const rows: { key: Trend["key"]; r: number | null; b: number | null; higherIsBetter: boolean }[] = [
    { key: "points", r: recent.pointsPerMatch, b: before.pointsPerMatch, higherIsBetter: true },
    { key: "goalsFor", r: recent.goalsFor, b: before.goalsFor, higherIsBetter: true },
    { key: "goalsAgainst", r: recent.goalsAgainst, b: before.goalsAgainst, higherIsBetter: false },
    { key: "xgFor", r: recent.xgFor, b: before.xgFor, higherIsBetter: true },
    { key: "xgAgainst", r: recent.xgAgainst, b: before.xgAgainst, higherIsBetter: false },
  ];
  return rows.flatMap(({ key, r, b, higherIsBetter }) => {
    if (r === null || b === null) return [];
    const recentRounded = round(r, key === "points" ? 1 : 2) ?? 0;
    const beforeRounded = round(b, key === "points" ? 1 : 2) ?? 0;
    // 1.19 → 1.20 goals conceded is noise, not "worse": small moves count as no change.
    const same = Math.abs(recentRounded - beforeRounded) < Math.abs(beforeRounded) * TREND_SAME_SHARE || recentRounded === beforeRounded;
    const better = same ? null : recentRounded > beforeRounded === higherIsBetter;
    return [{ key, before: beforeRounded, recent: recentRounded, better }];
  });
}
