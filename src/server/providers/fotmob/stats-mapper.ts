import { FOTMOB } from "@/config/match-room";
import type {
  GoalMoment,
  HeadToHead,
  ListedMatch,
  Meeting,
  MatchStats,
  SideStats,
} from "@/domain/match-stats";
import type { FetchedMatchRoom } from "@/domain/match-room";
import {
  HeadToHeadSchema,
  StatsSectionSchema,
  TeamFixturesSchema,
  type RawStatGroup,
} from "./stats-schemas";

/** Our field for each FotMob stat key. The first group that carries a key wins. */
const STAT_KEYS: Record<keyof SideStats, string> = {
  possession: "BallPossesion",
  xg: "expected_goals",
  xgOpenPlay: "expected_goals_open_play",
  xgSetPlay: "expected_goals_set_play",
  shots: "total_shots",
  shotsOnTarget: "ShotsOnTarget",
  bigChances: "big_chance",
  bigChancesMissed: "big_chance_missed_title",
  passes: "passes",
  accuratePasses: "accurate_passes",
  oppositionHalfPasses: "opposition_half_passes",
  touchesInOppositionBox: "touches_opp_box",
  corners: "corners",
  tackles: "matchstats.headers.tackles",
  interceptions: "interceptions",
  keeperSaves: "keeper_saves",
  duelsWon: "duel_won",
  fouls: "fouls",
};

/** 26 → 26, "1.32" → 1.32, "185 (71%)" → 185. Anything else is null, never a guess. */
export function readStatNumber(value: number | string | null | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const match = /^\s*(\d+(?:\.\d+)?)/.exec(value ?? "");
  return match ? Number(match[1]) : null;
}

/** Barça's matches as FotMob's team page lists them. Cancelled matches are left out. */
export function mapTeamFixtures(raw: unknown): ListedMatch[] {
  const parsed = TeamFixturesSchema.parse(raw);
  return parsed.fixtures.allFixtures.fixtures.flatMap((fixture) => {
    const barcaIsHome = fixture.home.id === FOTMOB.teamId;
    if (!barcaIsHome && fixture.away.id !== FOTMOB.teamId) return [];
    if (fixture.status.cancelled) return [];
    const kickoffAt = new Date(fixture.status.utcTime);
    if (Number.isNaN(kickoffAt.getTime())) return [];
    return [
      {
        externalId: String(fixture.id),
        kickoffAt,
        barcaIsHome,
        finished: fixture.status.finished === true,
      },
    ];
  });
}

/** Both sides' numbers, home first, as FotMob lists them. Null when no stat could be read. */
function readSides(groups: RawStatGroup[]): [SideStats, SideStats] | null {
  const byKey = new Map<string, [number | null, number | null]>();
  for (const group of groups) {
    for (const stat of group.stats ?? []) {
      if (!stat.key || byKey.has(stat.key) || !stat.stats || stat.stats.length !== 2) continue;
      const pair: [number | null, number | null] = [
        readStatNumber(stat.stats[0]),
        readStatNumber(stat.stats[1]),
      ];
      if (pair[0] === null && pair[1] === null) continue;
      byKey.set(stat.key, pair);
    }
  }
  if (byKey.size === 0) return null;
  const side = (index: 0 | 1) =>
    Object.fromEntries(
      Object.entries(STAT_KEYS).map(([field, key]) => [field, byKey.get(key)?.[index] ?? null]),
    ) as SideStats;
  return [side(0), side(1)];
}

/**
 * The team numbers for a played match. Formations and goals come from the Matchday Room's own
 * reading of the same reply, so both features agree on what happened.
 */
export function mapMatchStats(
  rawStats: unknown,
  room: Pick<FetchedMatchRoom, "barcaIsHome" | "details">,
): MatchStats | null {
  const parsed = StatsSectionSchema.parse(rawStats);
  const sides = readSides(parsed.Periods.All.stats);
  if (!sides) return null;
  const [home, away] = sides;
  const goals: GoalMoment[] | null =
    room.details.events
      ?.filter((event) => ["goal", "penalty-goal", "own-goal"].includes(event.kind))
      .map((event) => ({
        minute: event.minute,
        addedMinute: event.addedMinute,
        forBarca: event.forBarca,
      })) ?? null;
  return {
    barcaFormation: room.details.barca?.formation ?? null,
    opponentFormation: room.details.opponent?.formation ?? null,
    barca: room.barcaIsHome ? home : away,
    opponent: room.barcaIsHome ? away : home,
    goals,
  };
}

const SCORE = /^\s*(\d+)\s*-\s*(\d+)/;

/** Played meetings only, from Barça's side, newest first. */
export function mapHeadToHead(raw: unknown): HeadToHead {
  const barcaId = String(FOTMOB.teamId);
  const meetings: Meeting[] = HeadToHeadSchema.parse(raw).matches.flatMap((match) => {
    if (match.status.finished !== true || match.status.cancelled) return [];
    const isHome = String(match.home.id) === barcaId;
    if (!isHome && String(match.away.id) !== barcaId) return [];
    const score = SCORE.exec(match.status.scoreStr ?? "");
    const kickoffAt = new Date(match.status.utcTime ?? match.time?.utcTime ?? "");
    if (!score || Number.isNaN(kickoffAt.getTime())) return [];
    const home = Number(score[1]);
    const away = Number(score[2]);
    return [
      {
        kickoffAt,
        competition: match.league?.name?.trim() || "",
        isHome,
        goalsFor: isHome ? home : away,
        goalsAgainst: isHome ? away : home,
      },
    ];
  });
  meetings.sort((a, b) => b.kickoffAt.getTime() - a.kickoffAt.getTime());
  return { meetings };
}
