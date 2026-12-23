import { HIGHLIGHTLY } from "@/config/highlightly";
import type {
  LineupPlayer,
  MatchEventKind,
  MatchRoomDetails,
  MatchRoomEvent,
  RoomSideStats,
  TeamSheet,
} from "@/domain/match-room";
import { isInPlay, type FetchedLiveMatch, type LastGoal, type LivePhase } from "@/domain/live";
import { isSamePerson, knownName, type SourceName } from "./names";
import type { RawBoxPlayer, RawBoxScore, RawEvent, RawLineupPlayer, RawLineupSide, RawMatchDetail } from "./schemas";

type Lineups = { homeTeam: RawLineupSide; awayTeam: RawLineupSide };

const EVENT_KINDS: Record<string, MatchEventKind> = {
  Goal: "goal",
  Penalty: "penalty-goal",
  "Own Goal": "own-goal",
  "Yellow Card": "yellow",
  "Red Card": "red",
  "Missed Penalty": "missed-penalty",
};
const GOAL_KINDS: readonly MatchEventKind[] = ["goal", "penalty-goal", "own-goal"];

function readMinute(time: string): { minute: number; addedMinute: number | null } {
  const parts = /^(\d+)(?:\+(\d+))?$/.exec(time.trim());
  if (!parts) throw new Error(`Unreadable minute: ${time}`);
  return { minute: Number(parts[1]), addedMinute: parts[2] ? Number(parts[2]) : null };
}

function readRating(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const rating = Number(value);
  // An unused substitute can come with a rating of 0, which is not a rating.
  return Number.isFinite(rating) && rating > 0 ? rating : null;
}

/**
 * Where a player stands. The page draws x from right to left and y from Barça's goal upwards,
 * so the first man of a row, on the team's left, gets the largest x. The keeper stands a little off
 * the line and the forwards short of the edge, which leaves room for their shirts and names.
 */
const pitchSpot = (row: number, rows: number, place: number, places: number) => ({
  x: 1 - (place + 0.5) / places,
  y: 0.1 + (rows > 1 ? (row / (rows - 1)) * 0.77 : 0),
});

/** Two missing ids are not the same player. */
const isSameId = (a: number | null | undefined, b: number | null | undefined) => typeof a === "number" && a === b;

type SideInput = {
  teamId: number;
  lineup: RawLineupSide | null;
  box: RawBoxPlayer[];
  events: RawEvent[];
  knownNames: readonly string[];
};

type Person = { id: number | null; source: SourceName; shown: string };

function mapSide({ teamId, lineup, box, events, knownNames }: SideInput): { sheet: TeamSheet | null; people: Person[] } {
  const people: Person[] = [];
  const changes = events.filter((event) => event.type === "Substitution" && event.team.id === teamId);

  const toPlayer = (raw: RawLineupPlayer, pitch: LineupPlayer["pitch"]): LineupPlayer => {
    const numbers = box.find((player) => player.id === raw.id);
    const source = { name: raw.name, fullName: numbers?.fullName };
    const shown = knownName(source, knownNames);
    people.push({ id: raw.id, source, shown });
    const minuteOf = (event: RawEvent | undefined) => (event ? readMinute(event.time).minute : null);
    return {
      name: shown,
      shirtNumber: raw.number ?? null,
      isCaptain: numbers?.isCaptain === true,
      rating: readRating(numbers?.matchRating),
      pitch,
      // Only the player going off has an id; the one coming on is a name.
      subbedOnAt: minuteOf(
        changes.find((event) => event.substituted && (isSamePerson(source, event.substituted) || isSamePerson({ name: event.substituted }, raw.name))),
      ),
      subbedOffAt: minuteOf(changes.find((event) => isSameId(event.playerId, raw.id))),
    };
  };

  const rows = lineup?.initialLineup.filter((row) => row.length > 0) ?? [];
  let starters: LineupPlayer[];
  let bench: LineupPlayer[];
  if (rows.length > 0) {
    starters = rows.flatMap((row, r) => row.map((raw, i) => toPlayer(raw, pitchSpot(r, rows.length, i, row.length))));
    bench = (lineup?.substitutes ?? []).map((raw) => toPlayer(raw, null));
  } else {
    // Some matches come with player numbers but no lineup: the same teams, without positions.
    const fromBox = (substitute: boolean) =>
      box
        .filter((player) => player.isSubstitute === substitute)
        .map((player) => toPlayer({ id: player.id, name: player.name, number: player.shirtNumber }, null));
    starters = fromBox(false);
    bench = fromBox(true);
  }
  if (starters.length === 0) return { sheet: null, people };

  const formation = lineup?.formation?.trim() ?? "";
  return {
    sheet: {
      formation: /^\d(-\d)+$/.test(formation) ? formation : null,
      coach: null,
      starters,
      bench,
      absences: null,
    },
    people,
  };
}

function mapEvents(raw: RawEvent[], people: Person[]): MatchRoomEvent[] {
  return raw
    .flatMap((event): MatchRoomEvent[] => {
      const kind = EVENT_KINDS[event.type];
      if (!kind) return [];
      const player = people.find((person) => isSameId(person.id, event.playerId))?.shown ?? event.player;
      if (!player) throw new Error(`${event.type} without a player`);
      // An own goal arrives under the team it counted for, which is how the page tells it too.
      return [{ kind, ...readMinute(event.time), player, forBarca: event.team.id === HIGHLIGHTLY.teamId }];
    })
    .sort((a, b) => a.minute - b.minute || (a.addedMinute ?? 0) - (b.addedMinute ?? 0));
}

/** "1 - 2" as numbers, home side first. Null when there is no score yet. */
export function readScore(score: string | null | undefined): { home: number; away: number } | null {
  const parts = /^(\d+) - (\d+)$/.exec(score ?? "");
  return parts ? { home: Number(parts[1]), away: Number(parts[2]) } : null;
}

function goalsAddUp(events: MatchRoomEvent[], score: string, barcaIsHome: boolean): boolean {
  const parts = readScore(score);
  if (!parts) return false;
  const { home, away } = parts;
  const count = (forBarca: boolean) =>
    events.filter((event) => GOAL_KINDS.includes(event.kind) && event.forBarca === forBarca).length;
  return count(true) === (barcaIsHome ? home : away) && count(false) === (barcaIsHome ? away : home);
}

function mapStats(raw: RawMatchDetail["statistics"], teamId: number): RoomSideStats | null {
  const side = raw?.find((entry) => entry.team.id === teamId);
  if (!side || side.statistics.length === 0) return null;
  const value = (name: string) => side.statistics.find((stat) => stat.displayName === name)?.value ?? null;
  const onTarget = value("Shots on target");
  const offTarget = value("Shots off target");
  const blocked = value("Blocked shots");
  const possession = value("Possession");
  return {
    possession: possession === null ? null : Math.round(possession * 100),
    xg: value("Expected Goals"),
    shots: onTarget === null || offTarget === null || blocked === null ? null : onTarget + offTarget + blocked,
    shotsOnTarget: onTarget,
    bigChances: value("Big Chances Created"),
  };
}

export const hasBothTeams = (lineups: Lineups): boolean =>
  [lineups.homeTeam, lineups.awayTeam].every((side) => side.initialLineup.flat().length === 11);

export function mapMatchRoom(
  input: {
    externalId: string;
    lineups: Lineups;
    /** Null before the match is played. */
    match: RawMatchDetail | null;
    box: RawBoxScore;
    barcaNames: readonly string[];
  },
  warnings: string[],
): MatchRoomDetails {
  const { externalId, lineups, match, box, barcaNames } = input;
  const barcaIsHome = lineups.homeTeam.id === HIGHLIGHTLY.teamId;
  if (!barcaIsHome && lineups.awayTeam.id !== HIGHLIGHTLY.teamId) {
    throw new Error(`Highlightly match ${externalId} does not involve Barça`);
  }
  const [ours, theirs] = barcaIsHome ? [lineups.homeTeam, lineups.awayTeam] : [lineups.awayTeam, lineups.homeTeam];
  const side = (lineup: RawLineupSide, knownNames: readonly string[]) =>
    mapSide({
      teamId: lineup.id,
      lineup,
      box: box.find((entry) => entry.team.id === lineup.id)?.players ?? [],
      events: match?.events ?? [],
      knownNames,
    });
  const barca = side(ours, barcaNames);
  const opponent = side(theirs, []);

  let events: MatchRoomEvent[] | null = null;
  const score = match?.state.score.current ?? "";
  if (match?.events) {
    try {
      const mapped = mapEvents(match.events, [...barca.people, ...opponent.people]);
      if (goalsAddUp(mapped, score, barcaIsHome)) events = mapped;
      else warnings.push(`Highlightly match ${externalId}: goals do not add up to ${score}`);
    } catch {
      warnings.push(`Highlightly match ${externalId}: could not read events`);
    }
  }

  const barcaStats = mapStats(match?.statistics, ours.id);
  const opponentStats = mapStats(match?.statistics, theirs.id);
  return {
    barca: barca.sheet,
    opponent: opponent.sheet,
    lineupKind: barca.sheet && opponent.sheet ? "confirmed" : null,
    events,
    // Highlightly names no player of the match, and picking one ourselves would be inventing it.
    playerOfTheMatch: null,
    stadium: match?.venue?.name?.trim() || null,
    // Sent as "Hernandez Maeso, Francisco Jose".
    referee: match?.referee?.name?.trim().split(/,\s*/).reverse().join(" ") || null,
    stats: barcaStats && opponentStats ? { barca: barcaStats, opponent: opponentStats } : null,
  };
}

/** Every state in Highlightly's documentation. One we do not know counts as "not started": nothing is shown. */
const PHASES: Record<string, LivePhase> = {
  "First half": "first-half",
  "Half time": "half-time",
  "Second half": "second-half",
  "Extra time": "extra-time",
  "Break time": "break",
  Penalties: "penalties",
  "In progress": "in-play",
  Suspended: "paused",
  Interrupted: "paused",
  Finished: "finished",
  "Finished after penalties": "finished",
  "Finished after extra time": "finished",
  Postponed: "called-off",
  Cancelled: "called-off",
  Abandoned: "called-off",
  Awarded: "called-off",
};

export const readPhase = (state: string): LivePhase => PHASES[state] ?? "not-started";

export function mapLiveMatch(match: RawMatchDetail, details: MatchRoomDetails): FetchedLiveMatch {
  const phase = readPhase(match.state.description);
  const score = readScore(match.state.score.current);
  // `events` is null when the goals do not add up, so a scorer is never put against the wrong score.
  const goal = details.events?.filter((event) => GOAL_KINDS.includes(event.kind)).at(-1);
  const lastGoal: LastGoal | null = goal
    ? { player: goal.player, minute: goal.minute, addedMinute: goal.addedMinute, forBarca: goal.forBarca }
    : null;
  return {
    phase,
    minute: isInPlay(phase) ? (match.state.clock ?? null) : null,
    homeGoals: score?.home ?? null,
    awayGoals: score?.away ?? null,
    lastGoal,
    details,
  };
}
