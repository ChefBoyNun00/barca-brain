// Assists for the Squad page, counted from FotMob's match reports.
//
// football-data only records assists for players who have also scored, so a defender with three
// assists and no goals never appeared and everyone else's count could be short. FotMob's report
// for each match lists every Barça player's goals and assists, so adding them up gives the full
// count. It is only used when every finished match has a report: a season with a gap would
// undercount just like the old source, so then the page keeps football-data's numbers.

import { PLAYER_SEARCH_NAMES } from "@/config/photos";
import type { PlayerCompetitionStats, SeasonMatch, SquadPlayer } from "@/domain/home";
import type { MatchReport } from "@/domain/match-stats";
import { plain } from "../insights/faces";

export type AssistSource = "fotmob" | "football-data";

type Tally = { isLeague: boolean; goals: number; assists: number; appearances: number };

/** One FotMob player's season, split by competition. Keyed by FotMob's own player id. */
type FotmobSeason = { name: string; byCompetition: Map<string, Tally> };

const surname = (name: string) => plain(name).split(" ").at(-1) ?? "";

/**
 * Finds the squad player behind a FotMob name. The sources spell names differently ("Álex Balde"
 * / "Alejandro Balde", "Gavi" / "Pablo Gavira"), so it tries the same name, a known nickname,
 * then the surname when only one squad player has it. Anything less certain is null: a missing
 * assist is better than one given to the wrong player.
 */
export function squadFinder(squad: SquadPlayer[]): (name: string) => SquadPlayer | null {
  const byName = new Map<string, SquadPlayer | null>();
  const add = (key: string, player: SquadPlayer) =>
    byName.set(key, byName.has(key) && byName.get(key) !== player ? null : player);
  for (const player of squad) add(plain(player.name), player);
  for (const [official, known] of Object.entries(PLAYER_SEARCH_NAMES)) {
    const player = byName.get(plain(official));
    if (player) add(plain(known), player);
  }
  const bySurname = new Map<string, SquadPlayer | null>();
  for (const player of squad) {
    const key = surname(player.name);
    // Two squad players with one surname (the Garcías): don't guess.
    bySurname.set(key, bySurname.has(key) ? null : player);
  }
  return (name) => {
    const exact = byName.get(plain(name));
    if (exact !== undefined) return exact;
    return bySurname.get(surname(name)) ?? null;
  };
}

function tallySeason(played: SeasonMatch[], reports: Map<string, MatchReport>): Map<string, FotmobSeason> {
  const seasons = new Map<string, FotmobSeason>();
  for (const match of played) {
    for (const player of reports.get(match.id)?.players ?? []) {
      const season = seasons.get(player.id) ?? { name: player.name, byCompetition: new Map() };
      const tally = season.byCompetition.get(match.competition) ?? {
        isLeague: match.isLeague,
        goals: 0,
        assists: 0,
        appearances: 0,
      };
      tally.goals += player.goals;
      tally.assists += player.assists;
      if (player.minutes > 0) tally.appearances += 1;
      season.byCompetition.set(match.competition, tally);
      seasons.set(player.id, season);
    }
  }
  return seasons;
}

/** League first, then by name: the order the squad query uses. */
const byCompetition = (a: PlayerCompetitionStats, b: PlayerCompetitionStats) =>
  Number(b.isLeague) - Number(a.isLeague) || a.competition.localeCompare(b.competition);

function withAssists(player: SquadPlayer, season: FotmobSeason): SquadPlayer {
  const known = new Set(player.stats.map((row) => row.competition));
  // Rows football-data already has keep their goals and matches; only the assists change.
  // FotMob covered every match, so no assists in a competition is a real zero.
  const rows = player.stats.map((row) => ({
    ...row,
    assists: season.byCompetition.get(row.competition)?.assists ?? 0,
  }));
  // football-data only has rows where a player scored. Where he played without scoring, FotMob
  // fills the row in, so his assists there count and "Played" covers every competition.
  for (const [competition, tally] of season.byCompetition) {
    if (known.has(competition) || tally.appearances === 0) continue;
    rows.push({
      competition,
      isLeague: tally.isLeague,
      matches: tally.appearances,
      goals: tally.goals,
      assists: tally.assists,
    });
  }
  return { ...player, stats: rows.sort(byCompetition) };
}

/**
 * The squad with FotMob's assist counts, or the squad unchanged when FotMob is missing a
 * finished match. `source` says which one the page is showing.
 */
export function withFotmobAssists(
  squad: SquadPlayer[],
  matches: SeasonMatch[],
  reports: Map<string, MatchReport>,
): { squad: SquadPlayer[]; source: AssistSource } {
  const played = matches.filter((match) => match.status === "finished");
  const complete = played.length > 0 && played.every((match) => reports.get(match.id)?.players);
  if (!complete) return { squad, source: "football-data" };

  const find = squadFinder(squad);
  const claims = new Map<string, FotmobSeason[]>();
  const unmatched: string[] = [];
  for (const season of tallySeason(played, reports).values()) {
    const player = find(season.name);
    if (!player) {
      const assists = [...season.byCompetition.values()].reduce((total, tally) => total + tally.assists, 0);
      if (assists > 0) unmatched.push(`${season.name} (${assists})`);
      continue;
    }
    claims.set(player.id, [...(claims.get(player.id) ?? []), season]);
  }
  if (unmatched.length > 0) {
    // TODO(debt): assists from players we can't match are dropped — names the matcher doesn't
    // know yet — proper fix: add them to PLAYER_SEARCH_NAMES, or store FotMob's player id on players.
    console.warn(`FotMob assists with no squad player: ${unmatched.join(", ")}`);
  }

  return {
    source: "fotmob",
    squad: squad.map((player) => {
      const seasons = claims.get(player.id) ?? [];
      // Two FotMob players landing on one of ours means a name was matched wrongly: keep the old numbers.
      const [season] = seasons;
      return seasons.length === 1 && season ? withAssists(player, season) : player;
    }),
  };
}
