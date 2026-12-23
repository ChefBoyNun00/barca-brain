import type { SquadPlayer } from "@/domain/home";
import { getJersey } from "./jersey-data";

export type PlayerTotals = {
  goals: number;
  assists: number | null;
  matches: number | null;
};

export type SquadSort = "number" | "goals" | "name" | "youngest";

/** Blanks are skipped, not read as zero. All blank stays blank. */
function sumKnown(values: (number | null)[]): number | null {
  const known = values.filter((value) => value !== null);
  return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
}

export function getPlayerTotals(player: SquadPlayer): PlayerTotals {
  return {
    goals: player.stats.reduce((total, row) => total + row.goals, 0),
    assists: sumKnown(player.stats.map((row) => row.assists)),
    matches: sumKnown(player.stats.map((row) => row.matches)),
  };
}

export function getAge(birthDate: string | null, now: Date): number | null {
  if (!birthDate) return null;
  const born = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(born.getTime())) return null;
  const hadBirthday =
    now.getUTCMonth() > born.getUTCMonth() ||
    (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() >= born.getUTCDate());
  return now.getUTCFullYear() - born.getUTCFullYear() - (hadBirthday ? 0 : 1);
}

/** Null with no matches, or no goals: "0.00 per match" under a defender says nothing. */
export function formatGoalsPerMatch({ goals, matches }: PlayerTotals): string | null {
  if (!matches || goals === 0) return null;
  return (goals / matches).toFixed(2);
}

export function formatShareOfGoals(goals: number, teamGoals: number): string | null {
  if (teamGoals === 0 || goals === 0) return null;
  return `${Math.round((goals / teamGoals) * 100)}%`;
}

export function getInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

/** "Frenkie de Jong" is Frenkie + de Jong. A player known by one name has only the second part. */
export function splitName(name: string): { given: string; family: string } {
  const [first = "", ...rest] = name.split(/\s+/).filter(Boolean);
  return rest.length === 0 ? { given: "", family: first } : { given: first, family: rest.join(" ") };
}

const byName = (a: SquadPlayer, b: SquadPlayer) => a.name.localeCompare(b.name);

const NO_NUMBER = Number.MAX_SAFE_INTEGER;
const numberOf = (player: SquadPlayer) => getJersey(player).number ?? NO_NUMBER;

const SORTERS: Record<SquadSort, (a: SquadPlayer, b: SquadPlayer) => number> = {
  // Players without a number hang at the end of the rail.
  number: (a, b) => numberOf(a) - numberOf(b) || byName(a, b),
  goals: (a, b) => getPlayerTotals(b).goals - getPlayerTotals(a).goals || byName(a, b),
  name: byName,
  // An unknown birth date sorts last rather than looking oldest or youngest.
  youngest: (a, b) => (b.birthDate ?? "").localeCompare(a.birthDate ?? "") || byName(a, b),
};

export function sortSquad(squad: SquadPlayer[], sort: SquadSort): SquadPlayer[] {
  return [...squad].sort(SORTERS[sort]);
}
