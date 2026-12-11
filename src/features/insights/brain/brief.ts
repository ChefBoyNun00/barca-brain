// What Claude is given to write a match preview: the same numbers the page shows, as plain JSON,
// with the keys already put into English sentences. And the check run on what comes back: every
// number in the preview must be one of these, or the preview is thrown away.

import { BRAIN_FORM_MATCHES } from "@/config/insights";
import type { PreviewText } from "@/domain/brain";
import { translate, type TextKey } from "@/i18n/dictionary";
import type { Breakdown, SideView } from "./build";
import type { MatchKey } from "./keys";
import { pointsPerMatch, type TeamRecord } from "./profile";
import type { Rank } from "./ranks";

const round = (value: number, places: number) => Number(value.toFixed(places));

function record(r: TeamRecord) {
  return {
    played: r.played,
    won: r.won,
    drawn: r.drawn,
    lost: r.lost,
    points: r.points,
    goalsFor: r.goalsFor,
    goalsAgainst: r.goalsAgainst,
  };
}

function rankLine(rank: Rank) {
  return {
    measure: translate("en", `brain.metric.${rank.key}` as TextKey, { count: BRAIN_FORM_MATCHES }),
    rank: rank.rank,
    of: rank.of,
    value: rank.format === "share" ? Math.round(rank.value * 100) : round(rank.value, 2),
    unit: rank.format === "share" ? "percent" : rank.format === "ppg" ? "points per match" : "goals per match",
  };
}

function side(view: SideView, name: string) {
  const p = view.profile;
  return {
    name,
    table: view.standing ? { rank: view.standing.rank, points: view.standing.points, played: view.standing.played } : null,
    overall: record(p.overall),
    home: record(p.home),
    away: record(p.away),
    halves: {
      matches: p.halves.matches,
      scoredBeforeHalfTime: p.halves.scoredFirst,
      scoredAfterHalfTime: p.halves.scoredSecond,
      concededBeforeHalfTime: p.halves.concededFirst,
      concededAfterHalfTime: p.halves.concededSecond,
    },
    afterHalfTime: {
      aheadAtTheBreak: record(p.afterHalfTime.leading),
      levelAtTheBreak: record(p.afterHalfTime.level),
      behindAtTheBreak: record(p.afterHalfTime.trailing),
    },
    cleanSheets: p.cleanSheets,
    failedToScore: p.failedToScore,
    againstTopHalf: p.vsTopHalf ? record(p.vsTopHalf) : null,
    againstBottomHalf: p.vsBottomHalf ? record(p.vsBottomHalf) : null,
    lastMatches: p.matches.slice(-BRAIN_FORM_MATCHES).map((m) => ({
      opponent: m.opponent.name,
      venue: m.isHome ? "home" : "away",
      score: `${m.goalsFor}-${m.goalsAgainst}`,
      result: m.outcome,
    })),
    pointsPerMatchBefore: p.before.played > 0 ? round(pointsPerMatch(p.before) ?? 0, 1) : null,
    strengths: view.strengths.map(rankLine),
    weakSpots: view.weakSpots.map(rankLine),
    topScorers: view.scorers.map((s) => ({ name: s.name, goals: s.goals, assists: s.assists })),
  };
}

export const keySentence = (key: MatchKey, opponent: string) =>
  translate("en", `brain.key.${key.id}` as TextKey, { ...key.vars, opponent })
    // translate() isolates names with direction marks for Hebrew; English stays plain, but strip to be sure.
    .replace(/[⁦-⁩]/g, "");

export type PreviewBrief = ReturnType<typeof buildPreviewBrief>;

export function buildPreviewBrief(b: Breakdown) {
  const opponent = b.match.opponent?.name ?? "";
  return {
    match: {
      opponent,
      competition: b.match.competition,
      barcaVenue: b.match.isHome ? "home" : "away",
      round: b.match.round,
    },
    barca: side(b.barca, "Barça"),
    opponent: side(b.opponent, opponent),
    keys: b.keys.map((key) => ({
      tone: key.tone === "edge" ? "Barça's edge" : key.tone === "danger" ? "their threat" : "Barça's risk",
      text: keySentence(key, opponent),
      // The figure the page shows beside the key ("74%", "2/27"): the only percentages the writer may quote.
      figure: key.figure,
    })),
  };
}

/* ---------- The numbers check ---------- */

/**
 * Small numbers any sentence may use without them being data ("the last 5", "3 points for a win",
 * "two halves", the 90 minutes).
 */
const ALWAYS_ALLOWED = new Set(["0", "1", "2", "3", "4", "5", "45", "90"]);

/** Every number in the brief, in each form a writer might give it. */
export function allowedNumbers(brief: unknown): Set<string> {
  const allowed = new Set(ALWAYS_ALLOWED);
  const add = (value: number) => {
    allowed.add(String(value));
    allowed.add(String(Math.round(value)));
    allowed.add(value.toFixed(1));
    allowed.add(value.toFixed(2));
  };
  const walk = (value: unknown): void => {
    if (typeof value === "number") add(value);
    else if (typeof value === "string") for (const found of value.matchAll(/\d+(?:\.\d+)?/g)) add(Number(found[0]));
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(brief);
  return allowed;
}

/** Numbers in the preview that the brief cannot back. Empty means it passes. */
export function unbackedNumbers(preview: PreviewText, allowed: Set<string>): string[] {
  const text = [preview.headline, preview.standfirst, ...preview.body, ...preview.keyFacts].join(" ");
  const found = [...text.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(",", "."));
  return [...new Set(found.filter((n) => !allowed.has(n) && !allowed.has(String(Number(n)))))];
}
