// Where a team ranks in its competition on each measure, and what that makes its strengths and
// weak spots. A rank compares a team with every other team's same numbers, so "3rd for goals
// after half-time" means something a raw count does not.

import {
  PER_AREA_SHOWN,
  RANK_MIN_SAMPLE,
  RANK_MIN_TEAMS,
  STRENGTH_TOP_RANK,
  STRENGTHS_SHOWN,
  WEAK_SPOTS_SHOWN,
} from "@/config/insights";
import { pointsPerMatch, type TeamProfile } from "./profile";

export type MetricKey =
  | "goalsFor"
  | "goalsAgainst"
  | "scoredFirstHalf"
  | "scoredSecondHalf"
  | "concededFirstHalf"
  | "concededSecondHalf"
  | "cleanSheets"
  | "scoredIn"
  | "homeForm"
  | "awayForm"
  | "vsTopHalf"
  | "recentForm"
  | "fromBehind"
  | "leadsKept";

export type Area = "attack" | "defence" | "venue" | "character";

/** How a value reads: goals per match, a share of matches, or points per match. */
export type MetricFormat = "perMatch" | "share" | "ppg";

type Metric = {
  key: MetricKey;
  area: Area;
  better: "high" | "low";
  format: MetricFormat;
  /** Null when the team has too few matches for it. */
  value: (profile: TeamProfile) => number | null;
};

const perMatch = (total: number, matches: number) => (matches === 0 ? null : total / matches);
const sampled = (played: number, value: number | null) => (played < RANK_MIN_SAMPLE ? null : value);

export const METRICS: readonly Metric[] = [
  { key: "goalsFor", area: "attack", better: "high", format: "perMatch", value: (p) => perMatch(p.overall.goalsFor, p.overall.played) },
  { key: "scoredFirstHalf", area: "attack", better: "high", format: "perMatch", value: (p) => perMatch(p.halves.scoredFirst, p.halves.matches) },
  { key: "scoredSecondHalf", area: "attack", better: "high", format: "perMatch", value: (p) => perMatch(p.halves.scoredSecond, p.halves.matches) },
  { key: "scoredIn", area: "attack", better: "high", format: "share", value: (p) => perMatch(p.overall.played - p.failedToScore, p.overall.played) },
  { key: "goalsAgainst", area: "defence", better: "low", format: "perMatch", value: (p) => perMatch(p.overall.goalsAgainst, p.overall.played) },
  { key: "concededFirstHalf", area: "defence", better: "low", format: "perMatch", value: (p) => perMatch(p.halves.concededFirst, p.halves.matches) },
  { key: "concededSecondHalf", area: "defence", better: "low", format: "perMatch", value: (p) => perMatch(p.halves.concededSecond, p.halves.matches) },
  { key: "cleanSheets", area: "defence", better: "high", format: "share", value: (p) => perMatch(p.cleanSheets, p.overall.played) },
  { key: "homeForm", area: "venue", better: "high", format: "ppg", value: (p) => sampled(p.home.played, pointsPerMatch(p.home)) },
  { key: "awayForm", area: "venue", better: "high", format: "ppg", value: (p) => sampled(p.away.played, pointsPerMatch(p.away)) },
  {
    key: "vsTopHalf",
    area: "character",
    better: "high",
    format: "ppg",
    value: (p) => (p.vsTopHalf ? sampled(p.vsTopHalf.played, pointsPerMatch(p.vsTopHalf)) : null),
  },
  { key: "recentForm", area: "character", better: "high", format: "ppg", value: (p) => sampled(p.recent.played, pointsPerMatch(p.recent)) },
  {
    key: "fromBehind",
    area: "character",
    better: "high",
    format: "ppg",
    value: (p) => sampled(p.afterHalfTime.trailing.played, pointsPerMatch(p.afterHalfTime.trailing)),
  },
  {
    key: "leadsKept",
    area: "character",
    better: "high",
    format: "share",
    value: (p) => sampled(p.afterHalfTime.leading.played, perMatch(p.afterHalfTime.leading.won, p.afterHalfTime.leading.played)),
  },
];

export type Rank = {
  key: MetricKey;
  area: Area;
  format: MetricFormat;
  value: number;
  /** 1 is best. Teams on the same value share the better rank ("joint 2nd"). */
  rank: number;
  /** How many teams were ranked on this measure. */
  of: number;
  joint: boolean;
  /** The competition's middle value, for "against an average of…". */
  median: number;
};

/** Values equal to this many decimals count as level: 1.6667 and 1.6666 are the same rate. */
const LEVEL_PLACES = 6;
const level = (value: number) => Number(value.toFixed(LEVEL_PLACES));

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** Every team's rank on every measure it has enough matches for. */
export function rankTeams(profiles: TeamProfile[]): Map<string, Map<MetricKey, Rank>> {
  const out = new Map<string, Map<MetricKey, Rank>>(profiles.map((p) => [p.teamId, new Map()]));
  for (const metric of METRICS) {
    const valued = profiles.flatMap((p) => {
      const value = metric.value(p);
      return value === null ? [] : [{ teamId: p.teamId, value }];
    });
    if (valued.length < RANK_MIN_TEAMS) continue;
    const median = medianOf(valued.map((v) => v.value));
    const best = (a: number, b: number) => (metric.better === "high" ? b - a : a - b);
    for (const entry of valued) {
      const mine = level(entry.value);
      const ahead = valued.filter((other) => best(level(other.value), mine) < 0).length;
      const same = valued.filter((other) => level(other.value) === mine).length;
      out.get(entry.teamId)?.set(metric.key, {
        key: metric.key,
        area: metric.area,
        format: metric.format,
        value: entry.value,
        rank: ahead + 1,
        of: valued.length,
        joint: same > 1,
        median,
      });
    }
  }
  return out;
}

/** At most `limit`, and at most PER_AREA_SHOWN from one area, so four attacking ranks never crowd out the rest. */
function spread(ranks: Rank[], limit: number): Rank[] {
  const perArea = new Map<Area, number>();
  const picked: Rank[] = [];
  for (const rank of ranks) {
    const used = perArea.get(rank.area) ?? 0;
    if (used >= PER_AREA_SHOWN) continue;
    perArea.set(rank.area, used + 1);
    picked.push(rank);
    if (picked.length === limit) break;
  }
  return picked;
}

/** Where the team ranks near the top. Best first; ties keep the order of METRICS. */
export function strengthsOf(ranks: Map<MetricKey, Rank> | undefined): Rank[] {
  if (!ranks) return [];
  const order = METRICS.map((m) => m.key);
  const top = [...ranks.values()]
    .filter((r) => r.rank <= STRENGTH_TOP_RANK)
    .sort((a, b) => a.rank - b.rank || order.indexOf(a.key) - order.indexOf(b.key));
  return spread(top, STRENGTHS_SHOWN);
}

/**
 * Where the team ranks in the bottom half, worst first. An empty list is an answer too: the page
 * then says the lowest rank instead of calling a 5th place a weakness.
 */
export function weakSpotsOf(ranks: Map<MetricKey, Rank> | undefined): Rank[] {
  if (!ranks) return [];
  const order = METRICS.map((m) => m.key);
  const bottom = [...ranks.values()]
    .filter((r) => r.rank > r.of / 2)
    .sort((a, b) => b.rank / b.of - a.rank / a.of || order.indexOf(a.key) - order.indexOf(b.key));
  return spread(bottom, WEAK_SPOTS_SHOWN);
}

/** The measure the team ranks lowest on, for "no weak spot: their lowest rank is 6th". */
export function lowestRank(ranks: Map<MetricKey, Rank> | undefined): Rank | null {
  if (!ranks) return null;
  return [...ranks.values()].sort((a, b) => b.rank / b.of - a.rank / a.of)[0] ?? null;
}
