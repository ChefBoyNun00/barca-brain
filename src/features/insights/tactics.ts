// How a team plays, worked out from its match reports: style, shape and passing, players, and
// the coach's habits. The same functions describe Barça's season and the next opponent's last
// few matches, so both tabs measure the same things the same way. Pure functions.

import {
  GOAL_TIME_BUCKETS,
  PASS_LINKS_SHOWN,
  PLAYER_MIN_MINUTES,
  PLAYER_TRAIT_TOP,
  ROLE_SHIFT_ACROSS,
  ROLE_SHIFT_ALONG,
  SHAPE_PLAYERS,
} from "@/config/match-stats";
import type { MatchReport, PitchPoint, PlayerMatch, Shot, ShotSituation, SideStats } from "@/domain/match-stats";
import { mean, round } from "./insights";

/** One match report and its score, for the team the report is about. */
export type ReportedMatch = {
  id: string;
  opponent: string;
  kickoffAt: Date;
  goalsFor: number;
  goalsAgainst: number;
  report: MatchReport;
};

const PITCH_LENGTH_M = 105;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : null);

/** Totals of one stat over the matches where both sides have it. */
function totals(matches: ReportedMatch[], pick: (side: SideStats) => number | null) {
  const usable = matches.filter((m) => pick(m.report.team) !== null && pick(m.report.opponent) !== null);
  return {
    matches: usable.length,
    team: sum(usable.map((m) => pick(m.report.team) ?? 0)),
    opponent: sum(usable.map((m) => pick(m.report.opponent) ?? 0)),
  };
}

/**
 * Sums of several stats for one side, over the matches where that side has all of them, so a
 * share is never worked out from different matches above and below the line.
 */
function sideSums(matches: ReportedMatch[], side: "team" | "opponent", picks: ((s: SideStats) => number | null)[]) {
  const usable = matches.filter((m) => picks.every((pick) => pick(m.report[side]) !== null));
  return picks.map((pick) => sum(usable.map((m) => pick(m.report[side]) ?? 0)));
}

function perMatch(matches: ReportedMatch[], pick: (side: SideStats) => number | null, side: "team" | "opponent" = "team") {
  return mean(matches.flatMap((m) => (pick(m.report[side]) === null ? [] : [pick(m.report[side]) as number])));
}

/* ---------- Style ---------- */

export type SituationKey = "open-play" | "fast-break" | "set-piece" | "penalty";

export type ChanceMix = {
  shots: number;
  xg: number;
  /** Share of xG by how the chance came, 0 to 100. Corners and free kicks count as set pieces. */
  bySituation: Record<SituationKey, number>;
  xgPerShot: number | null;
  /** Share of shots from inside the box, 0 to 100. */
  insideBox: number | null;
  headers: number | null;
};

export const SITUATION_GROUP: Record<ShotSituation, SituationKey> = {
  "open-play": "open-play",
  "fast-break": "fast-break",
  corner: "set-piece",
  "set-piece": "set-piece",
  "free-kick": "set-piece",
  penalty: "penalty",
};

/** Penalty-box edge: 16.5m of 105 from goal, and 40.3m of 68 wide around the middle. */
const isInsideBox = (at: PitchPoint) => at.along >= 1 - 16.5 / 105 && Math.abs(at.across - 0.5) <= 40.3 / 68 / 2;

export function chanceMix(shots: Shot[]): ChanceMix {
  const xg = sum(shots.map((shot) => shot.xg));
  const bySituation: Record<SituationKey, number> = { "open-play": 0, "fast-break": 0, "set-piece": 0, penalty: 0 };
  for (const shot of shots) bySituation[SITUATION_GROUP[shot.situation]] += shot.xg;
  for (const key of Object.keys(bySituation) as SituationKey[]) {
    bySituation[key] = Math.round(pct(bySituation[key], xg) ?? 0);
  }
  return {
    shots: shots.length,
    xg,
    bySituation,
    xgPerShot: shots.length > 0 ? round(xg / shots.length, 2) : null,
    insideBox: round(pct(shots.filter((shot) => isInsideBox(shot.at)).length, shots.length), 0),
    headers: round(pct(shots.filter((shot) => shot.body === "head").length, shots.length), 0),
  };
}

export type TeamStyle = {
  matches: number;
  possession: number | null;
  passes: number | null;
  passAccuracy: number | null;
  /** Share of the team's passes played in its own half: patience in build-up. */
  ownHalfShare: number | null;
  /** Long balls as a share of all passes: how direct. */
  longBallShare: number | null;
  /** The team's share of all passes played in an opponent's half: who owned the territory. */
  fieldTilt: number | null;
  boxTouches: number | null;
  crosses: number | null;
  /** Share of completed final-third passes down each lane, from the team's own view. */
  lanes: { left: number; centre: number; right: number } | null;
  /** Opponent passes allowed per defensive action (tackle, interception, foul), whole pitch. Lower = more pressing. */
  ppda: number | null;
  /** How accurately opponents passed: lower means they were rushed. */
  opponentPassAccuracy: number | null;
  ballWins: number | null;
  recoveries: number | null;
  /** Opponents caught offside per match: a sign of a high line. */
  offsidesWon: number | null;
  xgFor: number | null;
  xgAgainst: number | null;
  shots: number | null;
  shotsAgainst: number | null;
  bigChances: number | null;
  bigChancesAgainst: number | null;
  attack: ChanceMix | null;
  defence: ChanceMix | null;
  /** Every shot, for the shot maps. */
  shotsFor: Shot[];
  shotsAgainstList: Shot[];
  finishing: { goals: number; xg: number } | null;
  keeping: { conceded: number; xg: number } | null;
  halves: { first: { xg: number; possession: number }; second: { xg: number; possession: number }; matches: number } | null;
  /** Average momentum per 15-minute spell: above 0 the team is on top. */
  momentum: number[] | null;
  goalTiming: { from: number; to: number; scored: number; conceded: number }[] | null;
};

export function buildStyle(matches: ReportedMatch[]): TeamStyle {
  const [passes = 0, accurate = 0] = sideSums(matches, "team", [(s) => s.passes, (s) => s.accuratePasses]);
  const [theirPasses = 0, theirAccurate = 0] = sideSums(matches, "opponent", [(s) => s.passes, (s) => s.accuratePasses]);
  const [ownHalf = 0, ownOppHalf = 0] = sideSums(matches, "team", [(s) => s.ownHalfPasses, (s) => s.oppositionHalfPasses]);
  const [longBalls = 0, longBallPasses = 0] = sideSums(matches, "team", [(s) => s.longBalls, (s) => s.passes]);
  const oppHalf = totals(matches, (s) => s.oppositionHalfPasses);

  const pressing = matches.filter(
    (m) => m.report.opponent.passes !== null && m.report.team.tackles !== null && m.report.team.interceptions !== null,
  );
  const defensiveActions = sum(
    pressing.map((m) => (m.report.team.tackles ?? 0) + (m.report.team.interceptions ?? 0) + (m.report.team.fouls ?? 0)),
  );
  const opponentPasses = sum(pressing.map((m) => m.report.opponent.passes ?? 0));

  const withLanes = matches.flatMap((m) => (m.report.lanes ? [m.report.lanes] : []));
  const laneTotal = sum(withLanes.map((l) => l.left + l.centre + l.right));

  const withShots = matches.filter((m) => m.report.shots !== null);
  const shotsFor = withShots.flatMap((m) => (m.report.shots ?? []).filter((shot) => shot.forTeam));
  const shotsAgainstList = withShots.flatMap((m) => (m.report.shots ?? []).filter((shot) => !shot.forTeam));

  const xgMatches = matches.filter((m) => m.report.team.xg !== null && m.report.opponent.xg !== null);
  const withHalves = matches.flatMap((m) => (m.report.halves ? [m.report.halves] : []));
  const half = (key: "first" | "second") => ({
    xg: round(mean(withHalves.map((h) => h[key].team.xg ?? 0)), 2) ?? 0,
    possession: round(mean(withHalves.map((h) => h[key].team.possession ?? 0)), 0) ?? 0,
  });

  const withMomentum = matches.flatMap((m) => (m.report.momentum ? [m.report.momentum] : []));
  const timed = matches.filter((m) => m.report.goals !== null);
  const buckets = GOAL_TIME_BUCKETS.map(([from, to]) => ({ from, to, scored: 0, conceded: 0 }));
  for (const m of timed) {
    for (const goal of m.report.goals ?? []) {
      const index = GOAL_TIME_BUCKETS.findIndex(([from, to]) => goal.minute >= from && goal.minute <= to);
      const bucket = buckets[index === -1 ? (goal.minute < 1 ? 0 : buckets.length - 1) : index];
      if (!bucket) continue;
      if (goal.forTeam) bucket.scored += 1;
      else bucket.conceded += 1;
    }
  }

  return {
    matches: matches.length,
    possession: round(perMatch(matches, (s) => s.possession), 0),
    passes: round(perMatch(matches, (s) => s.passes), 0),
    passAccuracy: round(pct(accurate, passes), 0),
    ownHalfShare: round(pct(ownHalf, ownHalf + ownOppHalf), 0),
    longBallShare: round(pct(longBalls, longBallPasses), 1),
    fieldTilt: round(pct(oppHalf.team, oppHalf.team + oppHalf.opponent), 0),
    boxTouches: round(perMatch(matches, (s) => s.touchesInOppositionBox), 0),
    crosses: round(perMatch(matches, (s) => s.crosses), 1),
    lanes:
      laneTotal > 0
        ? {
            left: Math.round((sum(withLanes.map((l) => l.left)) / laneTotal) * 100),
            centre: Math.round((sum(withLanes.map((l) => l.centre)) / laneTotal) * 100),
            right: Math.round((sum(withLanes.map((l) => l.right)) / laneTotal) * 100),
          }
        : null,
    ppda: defensiveActions > 0 ? round(opponentPasses / defensiveActions, 1) : null,
    opponentPassAccuracy: round(pct(theirAccurate, theirPasses), 0),
    ballWins: round(mean(pressing.map((m) => (m.report.team.tackles ?? 0) + (m.report.team.interceptions ?? 0))), 1),
    recoveries: round(
      mean(matches.flatMap((m) => (m.report.players ? [sum(m.report.players.map((p) => p.recoveries))] : []))),
      0,
    ),
    offsidesWon: round(perMatch(matches, (s) => s.offsides, "opponent"), 1),
    xgFor: round(perMatch(matches, (s) => s.xg), 2),
    xgAgainst: round(perMatch(matches, (s) => s.xg, "opponent"), 2),
    shots: round(perMatch(matches, (s) => s.shots), 1),
    shotsAgainst: round(perMatch(matches, (s) => s.shots, "opponent"), 1),
    bigChances: round(perMatch(matches, (s) => s.bigChances), 1),
    bigChancesAgainst: round(perMatch(matches, (s) => s.bigChances, "opponent"), 1),
    attack: shotsFor.length > 0 ? chanceMix(shotsFor) : null,
    defence: shotsAgainstList.length > 0 ? chanceMix(shotsAgainstList) : null,
    shotsFor,
    shotsAgainstList,
    finishing:
      xgMatches.length > 0
        ? { goals: sum(xgMatches.map((m) => m.goalsFor)), xg: round(sum(xgMatches.map((m) => m.report.team.xg ?? 0)), 1) ?? 0 }
        : null,
    keeping:
      xgMatches.length > 0
        ? { conceded: sum(xgMatches.map((m) => m.goalsAgainst)), xg: round(sum(xgMatches.map((m) => m.report.opponent.xg ?? 0)), 1) ?? 0 }
        : null,
    halves: withHalves.length > 0 ? { first: half("first"), second: half("second"), matches: withHalves.length } : null,
    momentum:
      withMomentum.length > 0
        ? GOAL_TIME_BUCKETS.map((_, index) => Math.round(mean(withMomentum.map((m) => m[index] ?? 0)) ?? 0))
        : null,
    goalTiming: timed.length > 0 ? buckets : null,
  };
}

/* ---------- Positions ---------- */

export type Position = "GK" | "LB" | "CB" | "RB" | "DM" | "CM" | "LM" | "RM" | "AM" | "LW" | "RW" | "ST";

/** The position a line-up slot stands for. Slots are seen from the team, attacking upwards. */
export function positionOf(slot: PitchPoint): Position {
  const { along, across } = slot;
  const left = across < 0.3;
  const right = across > 0.7;
  if (along < 0.2) return "GK";
  if (along < 0.4) return left ? "LB" : right ? "RB" : "CB";
  if (along < 0.6) {
    if (across < 0.2) return "LM";
    if (across > 0.8) return "RM";
    return along < 0.52 ? "DM" : "CM";
  }
  if (along < 0.8) return left ? "LW" : right ? "RW" : "AM";
  return left ? "LW" : right ? "RW" : "ST";
}

const isFullBack = (position: Position) => position === "LB" || position === "RB";
const isWide = (position: Position) => ["LW", "RW", "LM", "RM"].includes(position);

/** The position a player was most often given, or null if he never started. */
function usualPosition(appearances: PlayerMatch[]): Position | null {
  const counts = new Map<Position, number>();
  for (const appearance of appearances) {
    if (!appearance.slot) continue;
    const position = positionOf(appearance.slot);
    counts.set(position, (counts.get(position) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

const weightedPoint = (items: { point: PitchPoint; weight: number }[]): PitchPoint | null => {
  const weight = sum(items.map((item) => item.weight));
  if (weight === 0) return null;
  return {
    along: sum(items.map((item) => item.point.along * item.weight)) / weight,
    across: sum(items.map((item) => item.point.across * item.weight)) / weight,
  };
};

/* ---------- Shape and passing ---------- */

export type RoleShift = "inverts" | "steps-into-midfield" | "tucks-inside" | "pushes-high" | "drifts-inside" | "drops-deep" | "pushes-up";

export type ShapePlayer = {
  name: string;
  position: Position | null;
  minutes: number;
  /** Where the line-up puts him, on average. */
  slot: PitchPoint | null;
  /** Where he actually is on the ball, on average. */
  average: PitchPoint;
  shift: RoleShift | null;
};

export type PassLink = { a: string; b: string; perMatch: number };

export type Shape = {
  /** Matches with a pass network. */
  matches: number;
  formations: { formation: string; count: number }[];
  players: ShapePlayer[];
  links: PassLink[];
  /** Average height of the centre-backs on the ball, metres from their own goal. */
  lineHeight: number | null;
  /** Metres between the centre-backs and the most advanced three: how compact the team is. */
  length: number | null;
};

/** What a player's average position says about his role, compared with his line-up slot. */
export function roleShift(position: Position | null, slot: PitchPoint | null, average: PitchPoint): RoleShift | null {
  if (!position || !slot || position === "GK") return null;
  const forward = average.along - slot.along;
  const inward = Math.abs(slot.across - 0.5) - Math.abs(average.across - 0.5);
  if (isFullBack(position)) {
    if (inward >= ROLE_SHIFT_ACROSS && forward >= ROLE_SHIFT_ALONG) return "inverts";
    if (inward >= ROLE_SHIFT_ACROSS) return "tucks-inside";
    if (forward >= ROLE_SHIFT_ALONG) return "pushes-high";
    return null;
  }
  if (position === "CB") return forward >= ROLE_SHIFT_ALONG ? "steps-into-midfield" : null;
  if (isWide(position)) return inward >= ROLE_SHIFT_ACROSS ? "drifts-inside" : null;
  if (position === "ST" || position === "AM") return forward <= -ROLE_SHIFT_ALONG ? "drops-deep" : null;
  if (position === "DM" || position === "CM") return forward >= ROLE_SHIFT_ALONG ? "pushes-up" : null;
  return null;
}

export function buildShape(matches: ReportedMatch[]): Shape {
  const formationCounts = new Map<string, number>();
  for (const m of matches) {
    if (m.report.formation) formationCounts.set(m.report.formation, (formationCounts.get(m.report.formation) ?? 0) + 1);
  }
  const formations = [...formationCounts.entries()]
    .map(([formation, count]) => ({ formation, count }))
    .sort((a, b) => b.count - a.count || a.formation.localeCompare(b.formation));

  const networked = matches.filter((m) => m.report.players?.some((p) => p.average));
  const byPlayer = new Map<string, PlayerMatch[]>();
  for (const m of networked) {
    for (const player of m.report.players ?? []) {
      if (!player.average) continue;
      byPlayer.set(player.name, [...(byPlayer.get(player.name) ?? []), player]);
    }
  }
  const candidates = [...byPlayer.entries()]
    .map(([name, appearances]) => {
      const position = usualPosition(appearances);
      const average = weightedPoint(appearances.map((a) => ({ point: a.average as PitchPoint, weight: a.minutes })));
      const slot = weightedPoint(appearances.flatMap((a) => (a.slot ? [{ point: a.slot, weight: a.minutes }] : [])));
      return { name, position, minutes: sum(appearances.map((a) => a.minutes)), average, slot };
    })
    .filter((player): player is typeof player & { average: PitchPoint } => player.average !== null)
    .sort((a, b) => b.minutes - a.minutes);

  // The typical eleven: the most-used formation's positions, each filled by whoever started
  // there most (by minutes) in the matches with a pass network. Falls back to the most-used
  // players when no starting line-up is known.
  const template = networked
    .filter((m) => m.report.formation === formations[0]?.formation)
    .map((m) => (m.report.players ?? []).filter((p) => p.started && p.slot))
    .find((starters) => starters.length === SHAPE_PLAYERS);
  const needed = new Map<Position, number>();
  for (const starter of template ?? []) {
    const position = positionOf(starter.slot as PitchPoint);
    needed.set(position, (needed.get(position) ?? 0) + 1);
  }
  const startedMinutes = (name: string, position: Position) =>
    sum(
      (byPlayer.get(name) ?? [])
        .filter((a) => a.started && a.slot && positionOf(a.slot) === position)
        .map((a) => a.minutes),
    );
  const chosen: typeof candidates = [];
  for (const [position, count] of needed) {
    const best = candidates
      .filter((player) => !chosen.includes(player) && startedMinutes(player.name, position) > 0)
      .sort((a, b) => startedMinutes(b.name, position) - startedMinutes(a.name, position))
      .slice(0, count)
      .map((player) => ({ ...player, position }));
    chosen.push(...best);
  }
  const eleven =
    chosen.length === SHAPE_PLAYERS
      ? chosen
      : [
          ...candidates.filter((player) => player.position === "GK").slice(0, 1),
          ...candidates.filter((player) => player.position !== "GK"),
        ].slice(0, SHAPE_PLAYERS);
  const players: ShapePlayer[] = eleven.map((player) => ({
    ...player,
    shift: roleShift(player.position, player.slot, player.average),
  }));

  const shown = new Set(players.map((player) => player.name));
  const linkTotals = new Map<string, PassLink>();
  for (const m of networked) {
    for (const pair of m.report.passPairs ?? []) {
      if (!shown.has(pair.from) || !shown.has(pair.to)) continue;
      const [a, b] = [pair.from, pair.to].sort();
      const key = `${a}|${b}`;
      const link = linkTotals.get(key) ?? { a: a as string, b: b as string, perMatch: 0 };
      link.perMatch += pair.count;
      linkTotals.set(key, link);
    }
  }
  const links = [...linkTotals.values()]
    .map((link) => ({ ...link, perMatch: round(link.perMatch / Math.max(networked.length, 1), 1) ?? 0 }))
    .sort((a, b) => b.perMatch - a.perMatch)
    .slice(0, PASS_LINKS_SHOWN);

  const centreBacks = players.filter((player) => player.position === "CB");
  const front = [...players].sort((a, b) => b.average.along - a.average.along).slice(0, 3);
  const cbLine = mean(centreBacks.map((player) => player.average.along));
  const frontLine = mean(front.map((player) => player.average.along));

  return {
    matches: networked.length,
    formations,
    players,
    links,
    lineHeight: cbLine === null ? null : Math.round(cbLine * PITCH_LENGTH_M),
    length: cbLine === null || frontLine === null ? null : Math.round((frontLine - cbLine) * PITCH_LENGTH_M),
  };
}

/* ---------- Players ---------- */

export type Trait = "creator" | "finisher" | "progressor" | "dribbler" | "ball-winner" | "box-threat" | "aerial";

export type PlayerProfile = {
  name: string;
  position: Position | null;
  minutes: number;
  starts: number;
  appearances: number;
  rating: number | null;
  goals: number;
  assists: number;
  /** Per 90 minutes. */
  per90: {
    xg: number;
    xa: number;
    shots: number;
    chancesCreated: number;
    finalThirdPasses: number;
    dribbles: number;
    boxTouches: number;
    ballWins: number;
    recoveries: number;
    aerialsWon: number;
    touches: number;
  };
  passAccuracy: number | null;
  dribbleSuccess: number | null;
  duelSuccess: number | null;
  traits: Trait[];
  /** Where he is on average when on the ball, when the source had it. */
  average: PitchPoint | null;
  side: "left" | "centre" | "right" | null;
  /** How he shoots: share of shots with each foot and the head. */
  shooting: { left: number; right: number; head: number; insideBox: number } | null;
  /** The team-mate he passes to most, and how often per match. */
  favouriteTarget: { name: string; perMatch: number } | null;
};

const TRAIT_MEASURE: Record<Trait, (p: PlayerProfile) => number> = {
  creator: (p) => p.per90.xa + p.per90.chancesCreated / 4,
  finisher: (p) => p.per90.xg,
  progressor: (p) => p.per90.finalThirdPasses,
  dribbler: (p) => p.per90.dribbles,
  "ball-winner": (p) => p.per90.ballWins + p.per90.recoveries / 2,
  "box-threat": (p) => p.per90.boxTouches,
  aerial: (p) => p.per90.aerialsWon,
};

export function buildPlayers(matches: ReportedMatch[]): PlayerProfile[] {
  const byPlayer = new Map<string, { appearances: PlayerMatch[]; matchIds: string[] }>();
  for (const m of matches) {
    for (const player of m.report.players ?? []) {
      const entry = byPlayer.get(player.id) ?? { appearances: [], matchIds: [] };
      entry.appearances.push(player);
      entry.matchIds.push(m.id);
      byPlayer.set(player.id, entry);
    }
  }
  const shots = matches.flatMap((m) => (m.report.shots ?? []).filter((shot) => shot.forTeam));
  const passesFrom = new Map<string, Map<string, number>>();
  const networkedMatches = new Map<string, number>();
  for (const m of matches) {
    if (!m.report.passPairs) continue;
    for (const player of m.report.players ?? []) networkedMatches.set(player.name, (networkedMatches.get(player.name) ?? 0) + 1);
    for (const pair of m.report.passPairs) {
      const targets = passesFrom.get(pair.from) ?? new Map<string, number>();
      targets.set(pair.to, (targets.get(pair.to) ?? 0) + pair.count);
      passesFrom.set(pair.from, targets);
    }
  }

  const profiles = [...byPlayer.values()].flatMap(({ appearances }) => {
    const minutes = sum(appearances.map((a) => a.minutes));
    if (minutes < PLAYER_MIN_MINUTES) return [];
    const total = (pick: (a: PlayerMatch) => number) => sum(appearances.map(pick));
    const per90 = (pick: (a: PlayerMatch) => number) => round((total(pick) / minutes) * 90, 2) ?? 0;
    const name = appearances[0]?.name ?? "";
    const ratings = appearances.flatMap((a) => (a.rating === null ? [] : [a.rating]));
    const average = weightedPoint(appearances.flatMap((a) => (a.average ? [{ point: a.average, weight: a.minutes }] : [])));
    const own = shots.filter((shot) => shot.player === name);
    const targets = [...(passesFrom.get(name)?.entries() ?? [])].sort((a, b) => b[1] - a[1])[0];
    const share = (count: number) => Math.round((count / own.length) * 100);
    const profile: PlayerProfile = {
      name,
      position: usualPosition(appearances),
      minutes,
      starts: appearances.filter((a) => a.started).length,
      appearances: appearances.length,
      rating: round(mean(ratings), 2),
      goals: total((a) => a.goals),
      assists: total((a) => a.assists),
      per90: {
        xg: per90((a) => a.xg),
        xa: per90((a) => a.xa),
        shots: per90((a) => a.shots),
        chancesCreated: per90((a) => a.chancesCreated),
        finalThirdPasses: per90((a) => a.finalThirdPasses),
        dribbles: per90((a) => a.dribbles),
        boxTouches: per90((a) => a.boxTouches),
        ballWins: per90((a) => a.tackles + a.interceptions),
        recoveries: per90((a) => a.recoveries),
        aerialsWon: per90((a) => a.aerialsWon),
        touches: per90((a) => a.touches),
      },
      passAccuracy: round(pct(total((a) => a.accuratePasses), total((a) => a.passes)), 0),
      dribbleSuccess: round(pct(total((a) => a.dribbles), total((a) => a.dribbleAttempts)), 0),
      duelSuccess: round(pct(total((a) => a.duelsWon), total((a) => a.duelsWon + a.duelsLost)), 0),
      traits: [],
      average,
      side: average ? (average.across < 0.36 ? "left" : average.across > 0.64 ? "right" : "centre") : null,
      shooting:
        own.length >= 5
          ? {
              left: share(own.filter((shot) => shot.body === "left").length),
              right: share(own.filter((shot) => shot.body === "right").length),
              head: share(own.filter((shot) => shot.body === "head").length),
              insideBox: share(own.filter((shot) => isInsideBox(shot.at)).length),
            }
          : null,
      favouriteTarget: targets
        ? { name: targets[0], perMatch: round(targets[1] / Math.max(networkedMatches.get(name) ?? 1, 1), 1) ?? 0 }
        : null,
    };
    return [profile];
  });

  // Goalkeepers are left out of the rankings: their numbers measure something else.
  const outfield = profiles.filter((p) => p.position !== "GK");
  for (const trait of Object.keys(TRAIT_MEASURE) as Trait[]) {
    const measure = TRAIT_MEASURE[trait];
    [...outfield]
      .sort((a, b) => measure(b) - measure(a))
      .slice(0, PLAYER_TRAIT_TOP)
      .filter((p) => measure(p) > 0)
      .forEach((p) => p.traits.push(trait));
  }
  return profiles.sort((a, b) => b.minutes - a.minutes);
}

/* ---------- The coach ---------- */

export type SubstitutionPoint = { minute: number; count: number; state: "leading" | "level" | "trailing" };

export type CoachProfile = {
  coach: string | null;
  matches: number;
  formations: { formation: string; count: number }[];
  opponentFormations: { formation: string; count: number }[];
  /** Different starting elevens used. */
  distinctElevens: number;
  playersUsed: number;
  /** Starters changed from one match to the next, on average. */
  changesPerMatch: number | null;
  mostStarted: { name: string; starts: number }[];
  subsPerMatch: number | null;
  firstSubMinute: number | null;
  /** Share of matches where the first change came at half-time. */
  halfTimeChanges: number | null;
  /** Share of changes made two or more at once. */
  multipleChanges: number | null;
  /** Average minute of the first change, by the score at that moment. */
  firstSubByState: Record<"leading" | "level" | "trailing", number | null>;
  injuryChanges: number;
  /** Goals and assists by players who came off the bench. */
  benchGoals: number;
  benchAssists: number;
  /** One row per match: when the changes came, and the score then. */
  timeline: { id: string; opponent: string; changes: SubstitutionPoint[] }[];
};

function scoreStateAt(minute: number, goals: MatchReport["goals"]): "leading" | "level" | "trailing" {
  let difference = 0;
  for (const goal of goals ?? []) {
    if (goal.minute < minute) difference += goal.forTeam ? 1 : -1;
  }
  return difference > 0 ? "leading" : difference < 0 ? "trailing" : "level";
}

const countBy = (values: string[]) =>
  [...values.reduce((counts, value) => counts.set(value, (counts.get(value) ?? 0) + 1), new Map<string, number>()).entries()]
    .map(([formation, count]) => ({ formation, count }))
    .sort((a, b) => b.count - a.count || a.formation.localeCompare(b.formation));

export function buildCoach(matches: ReportedMatch[]): CoachProfile {
  const ordered = [...matches].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const coaches = countBy(ordered.flatMap((m) => (m.report.coach ? [m.report.coach] : [])));

  const elevens = ordered.flatMap((m) => {
    const starters = (m.report.players ?? []).filter((p) => p.started).map((p) => p.name);
    return starters.length >= 11 ? [new Set(starters)] : [];
  });
  const changes = elevens.slice(1).map((eleven, index) => {
    const previous = elevens[index] ?? new Set<string>();
    return [...eleven].filter((name) => !previous.has(name)).length;
  });
  const startCounts = new Map<string, number>();
  for (const eleven of elevens) for (const name of eleven) startCounts.set(name, (startCounts.get(name) ?? 0) + 1);

  const withSubs = ordered.filter((m) => m.report.substitutions !== null);
  const timeline = withSubs.map((m) => {
    const byMinute = new Map<number, number>();
    for (const sub of m.report.substitutions ?? []) byMinute.set(sub.minute, (byMinute.get(sub.minute) ?? 0) + 1);
    return {
      id: m.id,
      opponent: m.opponent,
      changes: [...byMinute.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([minute, count]) => ({ minute, count, state: scoreStateAt(minute, m.report.goals) })),
    };
  });
  const firsts = timeline.flatMap((row) => (row.changes[0] ? [row.changes[0]] : []));
  const allSubs = withSubs.flatMap((m) => m.report.substitutions ?? []);
  const firstByState = (state: SubstitutionPoint["state"]) =>
    round(mean(firsts.filter((first) => first.state === state).map((first) => first.minute)), 0);

  const bench = ordered.flatMap((m) => (m.report.players ?? []).filter((p) => !p.started));

  return {
    coach: coaches[0]?.formation ?? null,
    matches: ordered.length,
    formations: countBy(ordered.flatMap((m) => (m.report.formation ? [m.report.formation] : []))),
    opponentFormations: countBy(ordered.flatMap((m) => (m.report.opponentFormation ? [m.report.opponentFormation] : []))),
    distinctElevens: new Set(elevens.map((eleven) => [...eleven].sort().join("|"))).size,
    playersUsed: new Set(ordered.flatMap((m) => (m.report.players ?? []).map((p) => p.name))).size,
    changesPerMatch: round(mean(changes), 1),
    mostStarted: [...startCounts.entries()]
      .map(([name, starts]) => ({ name, starts }))
      .sort((a, b) => b.starts - a.starts || a.name.localeCompare(b.name))
      .slice(0, 11),
    subsPerMatch: round(mean(withSubs.map((m) => m.report.substitutions?.length ?? 0)), 1),
    firstSubMinute: round(mean(firsts.map((first) => first.minute)), 0),
    halfTimeChanges: round(pct(firsts.filter((first) => first.minute >= 45 && first.minute <= 46).length, firsts.length), 0),
    multipleChanges: round(
      pct(sum(timeline.flatMap((row) => row.changes.filter((c) => c.count >= 2).map((c) => c.count))), allSubs.length),
      0,
    ),
    firstSubByState: { leading: firstByState("leading"), level: firstByState("level"), trailing: firstByState("trailing") },
    injuryChanges: allSubs.filter((sub) => sub.reason === "injury").length,
    benchGoals: sum(bench.map((p) => p.goals)),
    benchAssists: sum(bench.map((p) => p.assists)),
    timeline,
  };
}
