import type { LeagueRow } from "@/domain/home";

export type TitleRace = {
  barca: LeagueRow;
  /** Second place while Barça lead; otherwise the leader. */
  rival: LeagueRow;
  /** Points between them, never negative. */
  gap: number;
  leading: boolean;
};

/** Where Barça stand in the league against the one club that matters most today. Null without a table. */
export function titleRaceOf(table: LeagueRow[]): TitleRace | null {
  const barca = table.find((row) => row.isBarca);
  if (!barca) return null;
  const leading = barca.rank === 1;
  const rival = leading
    ? table.find((row) => !row.isBarca && row.rank === 2)
    : table.find((row) => !row.isBarca && row.rank === 1);
  if (!rival) return null;
  return { barca, rival, gap: Math.abs(barca.points - rival.points), leading };
}
