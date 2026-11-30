import { GOAL_TIME_BUCKETS } from "@/config/match-stats";
import {
  MATCH_REPORT_VERSION,
  type GoalMoment,
  type HeadToHead,
  type ListedMatch,
  type MatchReport,
  type Meeting,
  type PassPair,
  type PlayerMatch,
  type Shot,
  type ShotSituation,
  type SideStats,
  type Substitution,
} from "@/domain/match-stats";
import {
  GoalEventsSchema,
  HeadToHeadSchema,
  MomentumSchema,
  PassNetworkSchema,
  PlayerStatsSchema,
  ReportLineupSchema,
  ShotmapSchema,
  StatsSectionSchema,
  TeamFixturesSchema,
  type RawLineupSide,
  type RawNetworkSide,
  type RawStatGroup,
} from "./stats-schemas";

// FotMob's pitch: 105 long and 68 wide. Its pass network puts a team's right touchline at y = 68,
// its shot map at y = 0, and its line-up layout at x = 0. Everything is turned into the domain's
// one convention here (see src/domain/match-stats.ts), so nothing downstream needs to know.
const PITCH_LENGTH = 105;
const PITCH_WIDTH = 68;
const FINAL_THIRD_FROM = PITCH_LENGTH * (2 / 3);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/* ---------- Numbers ---------- */

/** 26 → 26, "1.32" → 1.32, "185 (71%)" → 185. Anything else is null, never a guess. */
export function readStatNumber(value: number | string | null | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const match = /^\s*(\d+(?:\.\d+)?)/.exec(value ?? "");
  return match ? Number(match[1]) : null;
}

/** "23 (40%)" → 58 attempts (23 is 40% of them). Null without a usable percentage. */
export function readStatAttempts(value: number | string | null | undefined): number | null {
  const match = /^\s*(\d+)\s*\((\d+(?:\.\d+)?)%\)/.exec(typeof value === "string" ? value : "");
  if (!match) return null;
  const made = Number(match[1]);
  const percent = Number(match[2]);
  if (percent === 0) return made === 0 ? 0 : null;
  return Math.round((made * 100) / percent);
}

/** Our field for each FotMob team stat key. The first group that carries a key wins. */
const STAT_KEYS: Partial<Record<keyof SideStats, string>> = {
  possession: "BallPossesion",
  xg: "expected_goals",
  xgOpenPlay: "expected_goals_open_play",
  xgSetPlay: "expected_goals_set_play",
  shots: "total_shots",
  shotsOnTarget: "ShotsOnTarget",
  shotsInsideBox: "shots_inside_box",
  bigChances: "big_chance",
  bigChancesMissed: "big_chance_missed_title",
  passes: "passes",
  accuratePasses: "accurate_passes",
  ownHalfPasses: "own_half_passes",
  oppositionHalfPasses: "opposition_half_passes",
  accurateLongBalls: "long_balls_accurate",
  accurateCrosses: "accurate_crosses",
  touchesInOppositionBox: "touches_opp_box",
  corners: "corners",
  offsides: "Offsides",
  tackles: "matchstats.headers.tackles",
  interceptions: "interceptions",
  clearances: "clearances",
  keeperSaves: "keeper_saves",
  duelsWon: "duel_won",
  aerialsWon: "aerials_won",
  dribbles: "dribbles_succeeded",
  fouls: "fouls",
};

/** Fields that are worked out from another key's "made (percent%)" text. */
const ATTEMPT_KEYS: Partial<Record<keyof SideStats, string>> = {
  longBalls: "long_balls_accurate",
  crosses: "accurate_crosses",
};

type Raw = number | string | null | undefined;

/** Both sides' numbers, home first, as FotMob lists them. Null when no stat could be read. */
function readSides(groups: RawStatGroup[]): [SideStats, SideStats] | null {
  const byKey = new Map<string, [Raw, Raw]>();
  for (const group of groups) {
    for (const stat of group.stats ?? []) {
      if (!stat.key || byKey.has(stat.key) || !stat.stats || stat.stats.length !== 2) continue;
      if (stat.stats[0] == null && stat.stats[1] == null) continue;
      byKey.set(stat.key, [stat.stats[0], stat.stats[1]]);
    }
  }
  if (byKey.size === 0) return null;
  const fields = [
    ...Object.keys(STAT_KEYS),
    ...Object.keys(ATTEMPT_KEYS),
  ] as (keyof SideStats)[];
  const side = (index: 0 | 1) => {
    const stats = {} as SideStats;
    for (const field of fields) {
      const attemptsKey = ATTEMPT_KEYS[field];
      const key = attemptsKey ?? STAT_KEYS[field];
      const raw = key ? byKey.get(key)?.[index] : undefined;
      stats[field] = attemptsKey ? readStatAttempts(raw) : readStatNumber(raw);
    }
    return stats;
  };
  return [side(0), side(1)];
}

/* ---------- The season list ---------- */

/** A team's matches as FotMob's team page lists them, told from that team. Cancelled ones are left out. */
export function mapTeamFixtures(raw: unknown, teamId: number): ListedMatch[] {
  const parsed = TeamFixturesSchema.parse(raw);
  return parsed.fixtures.allFixtures.fixtures.flatMap((fixture) => {
    const isHome = fixture.home.id === teamId;
    if (!isHome && fixture.away.id !== teamId) return [];
    if (fixture.status.cancelled) return [];
    const kickoffAt = new Date(fixture.status.utcTime);
    if (Number.isNaN(kickoffAt.getTime())) return [];
    const [us, them] = isHome ? [fixture.home, fixture.away] : [fixture.away, fixture.home];
    const finished = fixture.status.finished === true;
    return [
      {
        externalId: String(fixture.id),
        kickoffAt,
        isHome,
        finished,
        opponent: { externalId: String(them.id), name: them.name?.trim() || "" },
        goalsFor: finished ? (us.score ?? null) : null,
        goalsAgainst: finished ? (them.score ?? null) : null,
        competition: fixture.tournament?.name?.trim() || "",
      },
    ];
  });
}

/* ---------- One match ---------- */

const SITUATIONS: Record<string, ShotSituation> = {
  RegularPlay: "open-play",
  FastBreak: "fast-break",
  FromCorner: "corner",
  SetPiece: "set-piece",
  ThrowInSetPiece: "set-piece",
  FreeKick: "free-kick",
  Penalty: "penalty",
};

function mapShots(raw: unknown, teamId: number): Shot[] {
  return ShotmapSchema.parse(raw).shots.flatMap((shot) => {
    // An own goal is not a shot by the side that scored it.
    if (shot.isOwnGoal) return [];
    const result =
      shot.eventType === "Goal"
        ? "goal"
        : shot.isBlocked
          ? "blocked"
          : shot.eventType === "AttemptSaved"
            ? "saved"
            : "missed";
    const body =
      shot.shotType === "LeftFoot" ? "left" : shot.shotType === "RightFoot" ? "right" : shot.shotType === "Header" ? "head" : "other";
    return [
      {
        minute: shot.min ?? 0,
        player: shot.playerName?.trim() || "",
        forTeam: shot.teamId === teamId,
        at: { along: clamp01(shot.x / PITCH_LENGTH), across: clamp01(1 - shot.y / PITCH_WIDTH) },
        xg: shot.expectedGoals ?? 0,
        situation: SITUATIONS[shot.situation ?? ""] ?? "open-play",
        body,
        result,
      } satisfies Shot,
    ];
  });
}

function mapGoals(raw: unknown, teamIsHome: boolean): GoalMoment[] {
  return GoalEventsSchema.parse(raw)
    .events.filter((event) => event.type === "Goal" && !event.isPenaltyShootoutEvent)
    .flatMap((event) => {
      if (typeof event.time !== "number" || typeof event.isHome !== "boolean") {
        throw new Error("Goal without a minute or a side");
      }
      return [{ minute: event.time, addedMinute: event.overloadTime || null, forTeam: event.isHome === teamIsHome }];
    })
    .sort((a, b) => a.minute - b.minute || (a.addedMinute ?? 0) - (b.addedMinute ?? 0));
}

function mapSubstitutions(side: RawLineupSide): Substitution[] {
  const everyone = [...(side.starters ?? []), ...(side.subs ?? [])];
  const changes = (type: string) =>
    everyone.flatMap((player) =>
      (player.performance?.substitutionEvents ?? [])
        .filter((event) => event.type === type)
        .map((event) => ({ name: player.name, minute: event.time, reason: event.reason ?? "" })),
    );
  const offs = changes("subOut");
  return changes("subIn")
    .sort((a, b) => a.minute - b.minute)
    .map((on) => {
      const index = offs.findIndex((off) => off.minute === on.minute);
      const off = index === -1 ? null : offs.splice(index, 1)[0];
      const reason = `${on.reason} ${off?.reason ?? ""}`.toLowerCase();
      return {
        minute: on.minute,
        on: on.name,
        off: off?.name ?? null,
        reason: reason.includes("injur") ? "injury" : reason.includes("tactical") ? "tactical" : "other",
      } satisfies Substitution;
    });
}

type PlayerStat = { value: number | null; total: number | null };

function readPlayerStats(raw: { stats?: { stats?: Record<string, { key?: string | null; stat?: { value?: number | null; total?: number | null } | null }> | null }[] | null }) {
  const byKey = new Map<string, PlayerStat>();
  for (const group of raw.stats ?? []) {
    for (const stat of Object.values(group.stats ?? {})) {
      if (!stat.key || byKey.has(stat.key)) continue;
      byKey.set(stat.key, { value: stat.stat?.value ?? null, total: stat.stat?.total ?? null });
    }
  }
  const value = (key: string) => byKey.get(key)?.value ?? 0;
  const total = (key: string) => byKey.get(key)?.total ?? 0;
  return { byKey, value, total };
}

function mapPlayers(
  rawStats: unknown,
  teamId: number,
  side: RawLineupSide | null,
  network: RawNetworkSide | null,
): PlayerMatch[] {
  const starters = new Map((side?.starters ?? []).map((player) => [player.id, player]));
  const averages = new Map(
    (network?.players ?? []).flatMap((player) =>
      typeof player.aggAvgX === "number" && typeof player.aggAvgY === "number"
        ? [[player.id, { along: clamp01(player.aggAvgX / PITCH_LENGTH), across: clamp01(player.aggAvgY / PITCH_WIDTH) }]]
        : [],
    ),
  );
  return Object.values(PlayerStatsSchema.parse(rawStats)).flatMap((player) => {
    if (player.teamId !== teamId) return [];
    const { byKey, value, total } = readPlayerStats(player);
    const minutes = value("minutes_played");
    if (minutes <= 0) return [];
    const layout = starters.get(player.id)?.verticalLayout;
    return [
      {
        id: player.id,
        name: player.name,
        started: starters.has(player.id),
        minutes,
        slot: layout ? { along: clamp01(layout.y), across: clamp01(1 - layout.x) } : null,
        average: averages.get(player.id) ?? null,
        rating: byKey.get("rating_title")?.value ?? null,
        goals: value("goals"),
        assists: value("assists"),
        xg: value("expected_goals"),
        xa: value("expected_assists"),
        shots: value("total_shots"),
        chancesCreated: value("chances_created"),
        passes: total("accurate_passes"),
        accuratePasses: value("accurate_passes"),
        finalThirdPasses: value("passes_into_final_third"),
        touches: value("touches"),
        boxTouches: value("touches_opp_box"),
        dribbles: value("dribbles_succeeded"),
        dribbleAttempts: total("dribbles_succeeded"),
        defensiveActions: value("defensive_actions"),
        tackles: value("matchstats.headers.tackles"),
        interceptions: value("interceptions"),
        recoveries: value("recoveries"),
        duelsWon: value("duel_won"),
        duelsLost: value("duel_lost"),
        aerialsWon: value("aerials_won"),
        dispossessed: value("dispossessed"),
        fouls: value("fouls"),
      } satisfies PlayerMatch,
    ];
  });
}

/** Completed passes between teammates, most first, and completed final-third passes by lane. */
function readNetwork(side: RawNetworkSide): { pairs: PassPair[]; lanes: MatchReport["lanes"] } {
  const names = new Map(side.players.map((player) => [player.id, player.name]));
  const passerByEvent = new Map<number, string>();
  const lanes = { left: 0, centre: 0, right: 0 };
  for (const event of side.events ?? []) {
    const [playerId, , , , x, y, completed, index] = event;
    if (typeof index === "number" && (typeof playerId === "number" || typeof playerId === "string")) {
      passerByEvent.set(index, String(playerId));
    }
    if (completed === true && typeof x === "number" && typeof y === "number" && x >= FINAL_THIRD_FROM) {
      // Pass network y: 0 is the team's left touchline.
      const lane = y < PITCH_WIDTH / 3 ? "left" : y < (PITCH_WIDTH * 2) / 3 ? "centre" : "right";
      lanes[lane] += 1;
    }
  }
  const counts = new Map<string, PassPair>();
  for (const pass of side.passes ?? []) {
    const [index, receiver] = pass;
    if (typeof index !== "number" || (typeof receiver !== "number" && typeof receiver !== "string")) continue;
    const passer = passerByEvent.get(index);
    const from = passer ? names.get(passer) : undefined;
    const to = names.get(String(receiver));
    if (!from || !to || from === to) continue;
    const key = `${from}→${to}`;
    const pair = counts.get(key) ?? { from, to, count: 0 };
    pair.count += 1;
    counts.set(key, pair);
  }
  const pairs = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 40);
  return { pairs, lanes: lanes.left + lanes.centre + lanes.right > 0 ? lanes : null };
}

function mapMomentum(raw: unknown, teamIsHome: boolean): number[] {
  const sums = GOAL_TIME_BUCKETS.map(() => ({ total: 0, count: 0 }));
  for (const point of MomentumSchema.parse(raw).main.data) {
    const index = GOAL_TIME_BUCKETS.findIndex(([from, to]) => point.minute >= from && point.minute <= to);
    const bucket = sums[index === -1 ? (point.minute < 1 ? 0 : sums.length - 1) : index];
    if (!bucket) continue;
    bucket.total += teamIsHome ? point.value : -point.value;
    bucket.count += 1;
  }
  return sums.map((bucket) => (bucket.count === 0 ? 0 : Math.round(bucket.total / bucket.count)));
}

/** Reads one optional section. A section that is there but unreadable is null and named in `warnings`. */
function readSection<T>(name: string, value: unknown, read: (value: unknown) => T, warnings: string[], matchId: string): T | null {
  if (value === undefined || value === null) return null;
  try {
    return read(value);
  } catch {
    warnings.push(`FotMob match ${matchId}: could not read ${name}`);
    return null;
  }
}

/**
 * The report on one played match, told from `teamId`'s side. Null when FotMob has no team
 * numbers for it (a match not yet played, or one it does not cover in depth).
 */
export function mapMatchReport(
  details: { general: { matchId: string; homeTeam: { id: number }; awayTeam: { id: number } }; content: Record<string, unknown> },
  network: unknown,
  teamId: number,
  warnings: string[],
): MatchReport | null {
  const { general, content } = details;
  const teamIsHome = general.homeTeam.id === teamId;
  if (!teamIsHome && general.awayTeam.id !== teamId) {
    throw new Error(`FotMob match ${general.matchId} does not involve team ${teamId}`);
  }
  const read = <T>(name: string, value: unknown, reader: (value: unknown) => T) =>
    readSection(name, value, reader, warnings, general.matchId);
  const order = <T>(home: T, away: T): [T, T] => (teamIsHome ? [home, away] : [away, home]);

  const stats = read("stats", content.stats, (value) => StatsSectionSchema.parse(value));
  const all = stats ? readSides(stats.Periods.All.stats) : null;
  if (!all) return null;
  const [team, opponent] = order(...all);

  const half = (period: { stats: RawStatGroup[] } | null | undefined) => {
    const sides = period ? readSides(period.stats) : null;
    if (!sides) return null;
    const [us, them] = order(...sides);
    return { team: us, opponent: them };
  };
  const first = half(stats?.Periods.FirstHalf);
  const second = half(stats?.Periods.SecondHalf);

  const lineup = read("lineup", content.lineup, (value) => {
    const parsed = ReportLineupSchema.parse(value);
    const [us, them] = order(parsed.homeTeam, parsed.awayTeam);
    return { us, them };
  });
  const passNetwork = read("pass network", network, (value) => {
    const parsed = PassNetworkSchema.parse(value);
    const side = parsed.home.id === teamId ? parsed.home : parsed.away.id === teamId ? parsed.away : null;
    if (!side) throw new Error("Pass network for other teams");
    return side;
  });
  const networkReading = passNetwork ? read("passes", passNetwork, (value) => readNetwork(value as RawNetworkSide)) : null;
  const facts = content.matchFacts as { events?: unknown } | null | undefined;

  return {
    version: MATCH_REPORT_VERSION,
    formation: lineup?.us.formation?.trim() || null,
    opponentFormation: lineup?.them.formation?.trim() || null,
    coach: lineup?.us.coach?.name?.trim() || null,
    team,
    opponent,
    halves: first && second ? { first, second } : null,
    goals: read("goals", facts?.events, (value) => mapGoals(value, teamIsHome)),
    shots: read("shot map", content.shotmap, (value) => mapShots(value, teamId)),
    players: read("player stats", content.playerStats, (value) =>
      mapPlayers(value, teamId, lineup?.us ?? null, passNetwork),
    ),
    passPairs: networkReading?.pairs ?? null,
    lanes: networkReading?.lanes ?? null,
    momentum: read("momentum", content.momentum, (value) => mapMomentum(value, teamIsHome)),
    substitutions: lineup ? mapSubstitutions(lineup.us) : null,
  };
}

const SCORE = /^\s*(\d+)\s*-\s*(\d+)/;

/** Played meetings only, from `teamId`'s side, newest first. */
export function mapHeadToHead(raw: unknown, teamId: number): HeadToHead {
  const ourId = String(teamId);
  const meetings: Meeting[] = HeadToHeadSchema.parse(raw).matches.flatMap((match) => {
    if (match.status.finished !== true || match.status.cancelled) return [];
    const isHome = match.home.id === ourId;
    if (!isHome && match.away.id !== ourId) return [];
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
