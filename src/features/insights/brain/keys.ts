// The keys to one match: where Barça's season meets the opponent's. Each key is a fixed rule over
// the two teams' numbers, so every claim on the page can be traced to a count. A key carries its
// numbers; the page and Claude's preview turn them into words.

import {
  KEY_BARCA_VENUE_LOSSES,
  KEY_BLANK_SHARE,
  KEY_COMEBACK_POINTS,
  KEY_DANGER_MIN_GOALS,
  KEY_DANGER_SHARE,
  KEY_DEFENCE_RANK_EDGE,
  KEY_FORM_SWING_PPG,
  KEY_HALF_MIN_GOALS,
  KEY_HALF_SHARE,
  KEY_VENUE_MIN_MATCHES,
  KEY_VENUE_RANK_EDGE,
  KEY_VS_TOP_HIGH_PPG,
  KEY_VS_TOP_LOW_PPG,
  KEYS_SHOWN,
  PROFILE_MIN_MATCHES,
} from "@/config/insights";
import type { CompetitionScorer } from "@/domain/brain";
import { pointsPerMatch, type TeamProfile } from "./profile";
import type { MetricKey, Rank } from "./ranks";

/** edge: where Barça can hurt them. danger: where they can hurt Barça. watch: Barça's own risk. */
export type KeyTone = "edge" | "danger" | "watch";

export type KeyId =
  | "fortress"
  | "weakAtHome"
  | "strongAway"
  | "weakAway"
  | "fadeMeetsSurge"
  | "fade"
  | "leakEarly"
  | "fastStart"
  | "lateThreat"
  | "flopVsTop"
  | "giantKiller"
  | "leaky"
  | "tight"
  | "blanks"
  | "formUp"
  | "formDown"
  | "comeback"
  | "dangerMan"
  | "barcaHome"
  | "barcaAway";

export type MatchKey = {
  id: KeyId;
  tone: KeyTone;
  /** Fills the sentence; {opponent} is added by the page in the visitor's language. */
  vars: { [name: string]: number | string };
  /** The one number shown big beside the sentence, already formatted. */
  figure: string;
  /** How strongly the numbers say it, for picking the KEYS_SHOWN most telling keys. */
  weight: number;
};

export type MatchKeyInput = {
  barca: TeamProfile;
  opponent: TeamProfile;
  barcaRanks: Map<MetricKey, Rank> | undefined;
  opponentRanks: Map<MetricKey, Rank> | undefined;
  /** Is Barça at home in this match? */
  barcaAtHome: boolean;
  /** The opponent's listed scorers in this competition, most goals first. */
  opponentScorers: CompetitionScorer[];
};

const share = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const oneDecimal = (value: number) => value.toFixed(1);
/** How close to the very top (1) or very bottom (of) a rank sits, 0 to 1. */
const nearTop = (rank: Rank) => 1 - (rank.rank - 1) / Math.max(1, rank.of - 1);
const nearBottom = (rank: Rank) => (rank.rank - 1) / Math.max(1, rank.of - 1);

export function buildMatchKeys(input: MatchKeyInput): MatchKey[] {
  const { barca, opponent, barcaRanks, opponentRanks, barcaAtHome, opponentScorers } = input;
  if (opponent.overall.played < PROFILE_MIN_MATCHES || barca.overall.played < PROFILE_MIN_MATCHES) return [];
  const keys: MatchKey[] = [];

  // Their record where this match is played: at home when Barça travel, away when Barça host.
  const venueKey: MetricKey = barcaAtHome ? "awayForm" : "homeForm";
  const venueRecord = barcaAtHome ? opponent.away : opponent.home;
  const venueRank = opponentRanks?.get(venueKey);
  if (venueRank && venueRecord.played >= KEY_VENUE_MIN_MATCHES) {
    const vars = { won: venueRecord.won, played: venueRecord.played, rank: venueRank.rank, of: venueRank.of };
    const figure = `${venueRecord.won}/${venueRecord.played}`;
    if (venueRank.rank <= KEY_VENUE_RANK_EDGE) {
      keys.push({ id: barcaAtHome ? "strongAway" : "fortress", tone: "danger", vars, figure, weight: 2 + nearTop(venueRank) });
    } else if (venueRank.rank > venueRank.of - KEY_VENUE_RANK_EDGE) {
      keys.push({ id: barcaAtHome ? "weakAway" : "weakAtHome", tone: "edge", vars, figure, weight: 2 + nearBottom(venueRank) });
    }
  }

  // When their goals go in and come back.
  const theirs = opponent.halves;
  const conceded = theirs.concededFirst + theirs.concededSecond;
  const scored = theirs.scoredFirst + theirs.scoredSecond;
  const ours = barca.halves;
  const ourScored = ours.scoredFirst + ours.scoredSecond;
  if (conceded >= KEY_HALF_MIN_GOALS && share(theirs.concededSecond, conceded) >= KEY_HALF_SHARE) {
    const late = share(theirs.concededSecond, conceded);
    const ourLate = share(ours.scoredSecond, ourScored);
    const meets = ourScored >= KEY_HALF_MIN_GOALS && ourLate >= KEY_HALF_SHARE;
    keys.push({
      id: meets ? "fadeMeetsSurge" : "fade",
      tone: "edge",
      vars: { late: theirs.concededSecond, total: conceded, ourLate: ours.scoredSecond, ourTotal: ourScored },
      figure: percent(late),
      weight: 2 + late + (meets ? 0.5 : 0),
    });
  } else if (conceded >= KEY_HALF_MIN_GOALS && share(theirs.concededFirst, conceded) >= KEY_HALF_SHARE) {
    const early = share(theirs.concededFirst, conceded);
    keys.push({
      id: "leakEarly",
      tone: "edge",
      vars: { early: theirs.concededFirst, total: conceded },
      figure: percent(early),
      weight: 2 + early,
    });
  }
  if (scored >= KEY_HALF_MIN_GOALS && share(theirs.scoredFirst, scored) >= KEY_HALF_SHARE) {
    const early = share(theirs.scoredFirst, scored);
    keys.push({ id: "fastStart", tone: "danger", vars: { early: theirs.scoredFirst, total: scored }, figure: percent(early), weight: 2 + early });
  } else if (scored >= KEY_HALF_MIN_GOALS && share(theirs.scoredSecond, scored) >= KEY_HALF_SHARE) {
    const late = share(theirs.scoredSecond, scored);
    keys.push({ id: "lateThreat", tone: "danger", vars: { late: theirs.scoredSecond, total: scored }, figure: percent(late), weight: 1.8 + late });
  }

  // Against the top half of the table, where Barça sit.
  const top = opponent.vsTopHalf;
  const topPpg = top ? pointsPerMatch(top) : null;
  if (top && topPpg !== null && top.played >= PROFILE_MIN_MATCHES) {
    const vars = { points: top.points, played: top.played, won: top.won };
    if (topPpg <= KEY_VS_TOP_LOW_PPG) {
      keys.push({ id: "flopVsTop", tone: "edge", vars, figure: `${top.points}/${top.played * 3}`, weight: 2.2 + (KEY_VS_TOP_LOW_PPG - topPpg) });
    } else if (topPpg >= KEY_VS_TOP_HIGH_PPG) {
      keys.push({ id: "giantKiller", tone: "danger", vars, figure: `${top.points}/${top.played * 3}`, weight: 2.2 + (topPpg - KEY_VS_TOP_HIGH_PPG) });
    }
  }

  // Their defence against the rest of the league.
  const against = opponentRanks?.get("goalsAgainst");
  if (against && against.rank > against.of - KEY_DEFENCE_RANK_EDGE) {
    keys.push({
      id: "leaky",
      tone: "edge",
      vars: { conceded: opponent.overall.goalsAgainst, played: opponent.overall.played, rank: against.rank, of: against.of },
      figure: oneDecimal(against.value),
      weight: 2 + nearBottom(against),
    });
  }
  const sheets = opponentRanks?.get("cleanSheets");
  if (sheets && sheets.rank <= KEY_DEFENCE_RANK_EDGE && opponent.cleanSheets > 0) {
    keys.push({
      id: "tight",
      tone: "danger",
      vars: { sheets: opponent.cleanSheets, played: opponent.overall.played, rank: sheets.rank, of: sheets.of },
      figure: `${opponent.cleanSheets}`,
      weight: 2 + nearTop(sheets),
    });
  }
  const blankShare = share(opponent.failedToScore, opponent.overall.played);
  if (blankShare >= KEY_BLANK_SHARE) {
    keys.push({
      id: "blanks",
      tone: "edge",
      vars: { blanks: opponent.failedToScore, played: opponent.overall.played },
      figure: `${opponent.failedToScore}/${opponent.overall.played}`,
      weight: 1.8 + blankShare,
    });
  }

  // Form: the last few matches against the ones before.
  const recentPpg = opponent.recent.played >= PROFILE_MIN_MATCHES ? pointsPerMatch(opponent.recent) : null;
  const beforePpg = opponent.before.played >= PROFILE_MIN_MATCHES ? pointsPerMatch(opponent.before) : null;
  if (recentPpg !== null && beforePpg !== null) {
    const swing = recentPpg - beforePpg;
    const vars = { points: opponent.recent.points, played: opponent.recent.played, before: oneDecimal(beforePpg) };
    const figure = `${opponent.recent.points}/${opponent.recent.played * 3}`;
    if (swing >= KEY_FORM_SWING_PPG) keys.push({ id: "formUp", tone: "danger", vars, figure, weight: 1.8 + swing });
    else if (swing <= -KEY_FORM_SWING_PPG) keys.push({ id: "formDown", tone: "edge", vars, figure, weight: 1.8 - swing });
  }

  // Character: points won from behind at the break.
  const behind = opponent.afterHalfTime.trailing;
  if (behind.points >= KEY_COMEBACK_POINTS) {
    keys.push({
      id: "comeback",
      tone: "danger",
      vars: { points: behind.points, played: behind.played },
      figure: `${behind.points}`,
      weight: 1.6 + behind.points / 10,
    });
  }

  // One player carrying their goals.
  const top1 = opponentScorers[0];
  const teamGoals = opponent.overall.goalsFor;
  if (top1 && top1.goals >= KEY_DANGER_MIN_GOALS && share(top1.goals, teamGoals) >= KEY_DANGER_SHARE) {
    keys.push({
      id: "dangerMan",
      tone: "danger",
      vars: { player: top1.name, goals: top1.goals, total: teamGoals },
      figure: percent(share(top1.goals, teamGoals)),
      weight: 2 + share(top1.goals, teamGoals),
    });
  }

  // Barça's own risk: points dropped at this kind of venue.
  const ourVenue = barcaAtHome ? barca.home : barca.away;
  const ourVenueRank = barcaRanks?.get(barcaAtHome ? "homeForm" : "awayForm");
  if (ourVenue.lost >= KEY_BARCA_VENUE_LOSSES) {
    keys.push({
      id: barcaAtHome ? "barcaHome" : "barcaAway",
      tone: "watch",
      vars: { lost: ourVenue.lost, played: ourVenue.played },
      figure: `${ourVenue.lost}`,
      weight: 1.5 + ourVenue.lost / 10 + (ourVenueRank ? nearBottom(ourVenueRank) : 0),
    });
  }

  return pick(keys);
}

/** The most telling keys, with at least one of each side when both exist, so a key list is never all good news. */
function pick(keys: MatchKey[]): MatchKey[] {
  const sorted = [...keys].sort((a, b) => b.weight - a.weight);
  const chosen = sorted.slice(0, KEYS_SHOWN);
  const hasEdge = chosen.some((k) => k.tone === "edge");
  const hasRisk = chosen.some((k) => k.tone !== "edge");
  const missing = !hasEdge
    ? sorted.find((k) => k.tone === "edge")
    : !hasRisk
      ? sorted.find((k) => k.tone !== "edge")
      : undefined;
  if (missing && chosen.length === KEYS_SHOWN) chosen[chosen.length - 1] = missing;
  else if (missing) chosen.push(missing);
  // Edges first, then dangers, then Barça's own: the order a coach would brief it.
  const order: { [tone in KeyTone]: number } = { edge: 0, danger: 1, watch: 2 };
  return chosen.sort((a, b) => order[a.tone] - order[b.tone] || b.weight - a.weight);
}
