// Names on the Insights page: squad players behind FotMob's player names, and club crests for
// FotMob's team names. The two sources spell names differently ("Alejandro Balde" / "Álex Balde",
// "Gavi" / "Pablo Gavira", "Real Madrid" / "Real Madrid CF"), so both are matched loosely.

import { PLAYER_SEARCH_NAMES } from "@/config/photos";
import type { SquadPlayer } from "@/domain/home";

/** "Álex  Balde" → "alex balde": no accents, no case, single spaces. */
export function plain(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
}

const surname = (name: string) => plain(name).split(" ").at(-1) ?? "";

/**
 * The squad player behind each name: same name, a known nickname (Gavi), or the same surname when
 * only one squad player has it. A name that can't be matched is left out.
 */
export function matchPlayers(names: string[], squad: SquadPlayer[]): Map<string, SquadPlayer> {
  const byName = new Map(squad.map((player) => [plain(player.name), player]));
  for (const [official, known] of Object.entries(PLAYER_SEARCH_NAMES)) {
    const player = byName.get(plain(official));
    if (player) byName.set(plain(known), player);
  }
  const bySurname = new Map<string, SquadPlayer | null>();
  for (const player of squad) {
    const key = surname(player.name);
    // Two squad players with one surname (the Garcías): don't guess.
    bySurname.set(key, bySurname.has(key) ? null : player);
  }
  return new Map(
    names.flatMap((name): [string, SquadPlayer][] => {
      const player = byName.get(plain(name)) ?? bySurname.get(surname(name));
      return player ? [[name, player]] : [];
    }),
  );
}

/** Words clubs add to their names that the other source may leave out. */
const CLUB_WORDS = new Set(["fc", "cf", "sc", "ac", "afc", "rc", "rcd", "ud", "cd", "sd", "ca", "club", "de", "futbol", "balompie", "1", "the"]);

const clubKey = (name: string) =>
  plain(name)
    .split(" ")
    .filter((word) => !CLUB_WORDS.has(word))
    .join(" ");

/** A crest for each club name, from teams we already know (the table, Barça's opponents). */
export function crestFinder(teams: { name: string; logoUrl: string | null }[]): (name: string) => string | null {
  const known = teams.filter((team): team is { name: string; logoUrl: string } => team.logoUrl !== null);
  const exact = new Map(known.map((team) => [clubKey(team.name), team.logoUrl]));
  return (name: string) => {
    const key = clubKey(name);
    if (!key) return null;
    const hit = exact.get(key);
    if (hit) return hit;
    // "Atlético" against "Atlético Madrid": one name holds the other, and only one club fits.
    const partial = new Set([...exact].filter(([other]) => other.includes(key) || key.includes(other)).map(([, logo]) => logo));
    return partial.size === 1 ? ([...partial][0] ?? null) : null;
  };
}

/** An id-safe slug for a name: "Frenkie de Jong" → "frenkie-de-jong". */
export const slug = (name: string) => plain(name).replace(/ /g, "-");
