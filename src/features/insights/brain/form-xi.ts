// The in-form eleven: from the latest matches' ratings, the best 4-3-3 made only of players who
// started a match in or next to the place they are given. Pure functions.

import { FORM_MIN_MATCHES, FORM_MIN_MINUTES, FORM_SLOT_REACH } from "@/config/insights";
import type { CloseMatch, RatedMatch } from "./up-close";

export type PlayerForm = {
  name: string;
  /** The average of the matches that count. */
  average: number;
  /** The matches that count, oldest first. */
  matches: RatedMatch[];
  /** Goals in the whole window, including short appearances. */
  goals: number;
};

/** Barça's 4-3-3, seen from behind their own goal: x is 1 at the left touchline, y is 0 at their goal. */
export const FORM_SLOTS = [
  { id: "gk", x: 0.5, y: 0.1 },
  { id: "lb", x: 0.88, y: 0.36 },
  { id: "lcb", x: 0.63, y: 0.36 },
  { id: "rcb", x: 0.38, y: 0.36 },
  { id: "rb", x: 0.13, y: 0.36 },
  { id: "lm", x: 0.83, y: 0.61 },
  { id: "cm", x: 0.5, y: 0.61 },
  { id: "rm", x: 0.17, y: 0.61 },
  { id: "lw", x: 0.83, y: 0.87 },
  { id: "st", x: 0.5, y: 0.87 },
  { id: "rw", x: 0.17, y: 0.87 },
] as const;

export type FormSlot = (typeof FORM_SLOTS)[number];
export type FormXi = {
  eleven: { slot: FormSlot; player: PlayerForm }[];
  /** The best-rated player with no place in it, so nobody wonders whether they were forgotten. */
  next: PlayerForm | null;
};

/** Every player with enough rated matches, best average first. */
export function playerForms(matches: CloseMatch[]): PlayerForm[] {
  const names = new Set(matches.flatMap((match) => [...match.ratings.keys()]));
  return [...names]
    .flatMap((name): PlayerForm[] => {
      const all = matches.flatMap((match) => match.ratings.get(name) ?? []);
      const counted = all.filter((line) => line.minutes >= FORM_MIN_MINUTES);
      if (counted.length < FORM_MIN_MATCHES) return [];
      return [
        {
          name,
          average: counted.reduce((sum, line) => sum + line.rating, 0) / counted.length,
          matches: counted,
          goals: all.reduce((sum, line) => sum + line.goals, 0),
        },
      ];
    })
    .sort((a, b) => b.average - a.average || a.name.localeCompare(b.name));
}

/** How far from this place the player started, on average; null when they never started near it. */
function distanceTo(player: PlayerForm, slot: FormSlot): number | null {
  const starts = player.matches.flatMap(({ spot }) => (spot ? [Math.hypot(spot.x - slot.x, spot.y - slot.y)] : []));
  if (!starts.some((distance) => distance <= FORM_SLOT_REACH)) return null;
  return starts.reduce((sum, distance) => sum + distance, 0) / starts.length;
}

/** So small that it never outweighs a rating: it only settles which of two equal places a player takes. */
const TIE_BREAK = 0.0001;

/** What an impossible place costs: more than any eleven's ratings together, so it is only taken when nothing else is left. */
const IMPOSSIBLE = 1_000;

/**
 * For each row, the column it gets, so that the total cost is the lowest there is (the Hungarian
 * method). There must be at least as many columns as rows. Its work grows with the size of the
 * table, not with the number of possible elevens, so a big squad costs no more than a small one.
 */
function cheapestAssignment(cost: number[][]): number[] {
  const rows = cost.length;
  const columns = cost[0]?.length ?? 0;
  const at = (row: number, column: number) => cost[row - 1]?.[column - 1] ?? IMPOSSIBLE;
  // Rows and columns count from 1; 0 means "nobody yet".
  const rowPrice = new Array<number>(rows + 1).fill(0);
  const columnPrice = new Array<number>(columns + 1).fill(0);
  const rowOf = new Array<number>(columns + 1).fill(0);
  for (let row = 1; row <= rows; row++) {
    const cameFrom = new Array<number>(columns + 1).fill(0);
    const slack = new Array<number>(columns + 1).fill(Infinity);
    const visited = new Array<boolean>(columns + 1).fill(false);
    let column = 0;
    rowOf[0] = row;
    do {
      visited[column] = true;
      const current = rowOf[column] as number;
      let step = Infinity;
      let next = 0;
      for (let j = 1; j <= columns; j++) {
        if (visited[j]) continue;
        const reduced = at(current, j) - (rowPrice[current] as number) - (columnPrice[j] as number);
        if (reduced < (slack[j] as number)) {
          slack[j] = reduced;
          cameFrom[j] = column;
        }
        if ((slack[j] as number) < step) {
          step = slack[j] as number;
          next = j;
        }
      }
      for (let j = 0; j <= columns; j++) {
        if (visited[j]) {
          rowPrice[rowOf[j] as number]! += step;
          columnPrice[j]! -= step;
        } else {
          slack[j]! -= step;
        }
      }
      column = next;
    } while (rowOf[column] !== 0);
    // Hand each player on the path over to the row that now wants them.
    while (column !== 0) {
      const previous = cameFrom[column] as number;
      rowOf[column] = rowOf[previous] as number;
      column = previous;
    }
  }
  const columnOf = new Array<number>(rows).fill(-1);
  rowOf.forEach((row, column) => {
    if (column > 0 && row > 0) columnOf[row - 1] = column - 1;
  });
  return columnOf;
}

/**
 * The eleven with the highest total rating, so one star never takes a place that leaves a hole
 * elsewhere; players equal in two places each take the one nearer to where they really started. Null when any place has nobody to fill it.
 */
export function pickFormXi(matches: CloseMatch[]): FormXi | null {
  const forms = playerForms(matches);
  if (forms.length < FORM_SLOTS.length) return null;
  const distances = FORM_SLOTS.map((slot) => forms.map((player) => distanceTo(player, slot)));
  const picks = cheapestAssignment(
    distances.map((row) => row.map((away, i) => (away === null ? IMPOSSIBLE : away * TIE_BREAK - (forms[i] as PlayerForm).average))),
  );
  const eleven = FORM_SLOTS.flatMap((slot, i) => {
    const pick = picks[i] ?? -1;
    const player = forms[pick];
    return player && distances[i]?.[pick] != null ? [{ slot, player }] : [];
  });
  if (eleven.length < FORM_SLOTS.length) return null;
  return { eleven, next: forms.find((_, i) => !picks.includes(i)) ?? null };
}
