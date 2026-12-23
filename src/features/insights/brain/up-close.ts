// Barça's latest matches with their full numbers: expected goals, the ball, the shots, and what each
// player was rated. Pure functions over the stored match rooms, so every figure on the page is testable.

import { FULL_MATCH_MINUTES } from "@/config/insights";
import type { HomeTeam, SeasonMatch } from "@/domain/home";
import type { LineupPlayer, MatchRoom, MatchRoomEvent, RoomSideStats } from "@/domain/match-room";

/** One player's match: how long they played and what the source rated them. */
export type RatedMatch = {
  matchId: string;
  rating: number;
  minutes: number;
  goals: number;
  /** Where they started, 0 to 1 on each axis; null for a substitute. */
  spot: { x: number; y: number } | null;
};

export type CloseMatch = {
  id: string;
  kickoffAt: Date;
  competition: string;
  isHome: boolean;
  opponent: HomeTeam;
  goalsFor: number;
  goalsAgainst: number;
  /** Expected goals, always known here: a match without them is left out. */
  xgFor: number;
  xgAgainst: number;
  barca: RoomSideStats;
  opponentStats: RoomSideStats;
  /** Each rated Barça player, by name. */
  ratings: Map<string, RatedMatch>;
};

export type UpClose = {
  /** Oldest first. */
  matches: CloseMatch[];
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number;
  xgAgainst: number;
};

const GOALS: readonly MatchRoomEvent["kind"][] = ["goal", "penalty-goal", "own-goal"];

/**
 * The score: our own feed's, or counted from the match events when the feed has not caught up
 * (it does not cover the Copa del Rey). Null when neither knows.
 */
export function scoreOf(
  match: Pick<SeasonMatch, "goalsFor" | "goalsAgainst">,
  events: MatchRoomEvent[] | null,
): { goalsFor: number; goalsAgainst: number } | null {
  if (match.goalsFor !== null && match.goalsAgainst !== null) return { goalsFor: match.goalsFor, goalsAgainst: match.goalsAgainst };
  if (events === null) return null;
  const goals = events.filter((event) => GOALS.includes(event.kind));
  const goalsFor = goals.filter((event) => event.forBarca).length;
  return { goalsFor, goalsAgainst: goals.length - goalsFor };
}

/** Minutes on the pitch, up to a substitution or a red card. Stoppage time is not counted. */
function minutesOf(player: LineupPlayer, started: boolean, redAt: number | null): number {
  const on = started ? 0 : (player.subbedOnAt ?? FULL_MATCH_MINUTES);
  const off = Math.min(player.subbedOffAt ?? FULL_MATCH_MINUTES, redAt ?? FULL_MATCH_MINUTES, FULL_MATCH_MINUTES);
  return Math.max(0, off - on);
}

function ratingsOf(matchId: string, room: MatchRoom): Map<string, RatedMatch> {
  const events = room.events ?? [];
  const line = (player: LineupPlayer, started: boolean): [string, RatedMatch][] => {
    if (player.rating === null) return [];
    const redAt = events.find((e) => e.kind === "red" && e.forBarca && e.player === player.name)?.minute ?? null;
    return [
      [
        player.name,
        {
          matchId,
          rating: player.rating,
          minutes: minutesOf(player, started, redAt),
          goals: events.filter((e) => e.forBarca && (e.kind === "goal" || e.kind === "penalty-goal") && e.player === player.name).length,
          spot: started ? player.pitch : null,
        },
      ],
    ];
  };
  return new Map([
    ...(room.barca?.starters ?? []).flatMap((player) => line(player, true)),
    ...(room.barca?.bench ?? []).flatMap((player) => line(player, false)),
  ]);
}

/** Null when no stored match has both sides' expected goals and a score. */
export function buildUpClose(matches: SeasonMatch[], rooms: Map<string, MatchRoom>): UpClose | null {
  const close = matches
    .flatMap((match): CloseMatch[] => {
      const room = rooms.get(match.id);
      const score = room ? scoreOf(match, room.events) : null;
      const xgFor = room?.stats?.barca.xg ?? null;
      const xgAgainst = room?.stats?.opponent.xg ?? null;
      if (!room?.stats || !score || !match.opponent || xgFor === null || xgAgainst === null) return [];
      return [
        {
          id: match.id,
          kickoffAt: match.kickoffAt,
          competition: match.competition,
          isHome: match.isHome,
          opponent: match.opponent,
          ...score,
          xgFor,
          xgAgainst,
          barca: room.stats.barca,
          opponentStats: room.stats.opponent,
          ratings: ratingsOf(match.id, room),
        },
      ];
    })
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  if (close.length === 0) return null;
  const sum = (value: (match: CloseMatch) => number) => close.reduce((total, match) => total + value(match), 0);
  return {
    matches: close,
    goalsFor: sum((m) => m.goalsFor),
    goalsAgainst: sum((m) => m.goalsAgainst),
    xgFor: sum((m) => m.xgFor),
    xgAgainst: sum((m) => m.xgAgainst),
  };
}
