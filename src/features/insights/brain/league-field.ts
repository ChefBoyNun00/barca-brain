// Barça against the whole league on a few measures: every team's value placed on one line, so the
// gap to the rest can be seen, not only the rank. Pure functions.

import type { ResultTeam } from "@/domain/brain";
import type { BrainData } from "./build";
import { buildAllProfiles } from "./profile";
import { METRICS, rankTeams, type MetricKey, type Rank } from "./ranks";

/** The measures on the page: attack, defence, then the matches that decide a title. */
export const FIELD_METRICS = [
  "goalsFor",
  "goalsAgainst",
  "cleanSheets",
  "scoredSecondHalf",
  "awayForm",
  "vsTopHalf",
] as const satisfies readonly MetricKey[];

export type FieldLine = {
  metric: MetricKey;
  barca: Rank;
  /** Who does it best when that is not Barça, and how many teams share it. */
  leader: { team: ResultTeam; value: number; count: number } | null;
  /** Every ranked team, 0 (worst in the league) to 1 (best). */
  teams: { id: string; at: number; isBarca: boolean }[];
};

export function leagueField(data: BrainData, leagueId: string): FieldLine[] {
  const ranks = rankTeams(buildAllProfiles(data.results, data.standings, leagueId));
  const teams = new Map(
    data.results.filter((r) => r.competitionId === leagueId).flatMap((r) => [r.home, r.away]).map((team) => [team.id, team]),
  );
  return FIELD_METRICS.flatMap((metric): FieldLine[] => {
    const barca = ranks.get(data.barcaId)?.get(metric);
    const lowBest = METRICS.find((m) => m.key === metric)?.better === "low";
    if (!barca) return [];
    const valued = [...ranks].flatMap(([id, byMetric]) => {
      const rank = byMetric.get(metric);
      return rank ? [{ id, rank }] : [];
    });
    const values = valued.map((v) => v.rank.value);
    const least = Math.min(...values);
    const spread = Math.max(...values) - least;
    const at = (value: number) => (spread === 0 ? 0.5 : lowBest ? 1 - (value - least) / spread : (value - least) / spread);
    const first = valued.filter((v) => v.rank.rank === 1);
    const leader = teams.get(first[0]?.id ?? "");
    return [
      {
        metric,
        barca,
        leader: barca.rank === 1 || !leader || !first[0] ? null : { team: leader, value: first[0].rank.value, count: first.length },
        teams: valued.map((v) => ({ id: v.id, at: at(v.rank.value), isBarca: v.id === data.barcaId })),
      },
    ];
  });
}
