// The great league seasons this Barça is measured against on the Insights page: points after each of
// the 38 matches. Counted from the match results on football-data.co.uk; every season's final points
// and goals agree with the published league tables. Only seasons with three points for a win.

import { MOMENTS, type Moment } from "./moments";

export type LegendSeason = {
  /** "2008/09" */
  season: string;
  /** Points after each league match. */
  points: readonly number[];
  goals: number;
  /** What they won, by the names in display.ts. */
  won: readonly string[];
  /** A photo from that same season. */
  moment: Moment;
};

export const LEGEND_SEASONS: readonly LegendSeason[] = [
  {
    season: "2004/05",
    goals: 73,
    won: ["Primera Division"],
    moment: MOMENTS.parade2005,
    // prettier-ignore
    points: [3, 6, 7, 10, 13, 16, 19, 22, 23, 26, 26, 29, 32, 35, 38, 39, 42, 42, 45, 48, 51, 51, 54, 57, 58, 59, 62, 65, 68, 69, 69, 72, 75, 78, 81, 82, 83, 84],
  },
  {
    season: "2008/09",
    goals: 105,
    won: ["Primera Division", "Champions League", "Copa del Rey"],
    moment: MOMENTS.rome2009,
    // prettier-ignore
    points: [0, 1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 29, 32, 35, 38, 41, 44, 47, 50, 53, 56, 59, 60, 60, 60, 63, 66, 69, 72, 75, 78, 81, 82, 85, 86, 86, 86, 87],
  },
  {
    season: "2009/10",
    goals: 98,
    won: ["Primera Division"],
    moment: MOMENTS.huddle2010,
    // prettier-ignore
    points: [3, 6, 9, 12, 15, 18, 19, 22, 23, 26, 27, 30, 33, 36, 39, 40, 43, 46, 49, 52, 55, 55, 58, 61, 62, 65, 68, 71, 74, 77, 80, 83, 84, 87, 90, 93, 96, 99],
  },
  {
    season: "2010/11",
    goals: 95,
    won: ["Primera Division", "Champions League"],
    moment: MOMENTS.wembley2011,
    // prettier-ignore
    points: [3, 3, 6, 9, 12, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52, 55, 58, 61, 62, 65, 68, 71, 74, 75, 78, 81, 84, 85, 88, 88, 91, 92, 93, 96],
  },
  {
    season: "2012/13",
    goals: 115,
    won: ["Primera Division"],
    moment: MOMENTS.campNou2013,
    // prettier-ignore
    points: [3, 6, 9, 12, 15, 18, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52, 55, 55, 58, 59, 62, 65, 68, 68, 71, 74, 75, 78, 81, 84, 85, 88, 91, 94, 97, 100],
  },
  {
    season: "2014/15",
    goals: 110,
    won: ["Primera Division", "Champions League", "Copa del Rey"],
    moment: MOMENTS.berlin,
    // prettier-ignore
    points: [3, 6, 9, 12, 13, 16, 19, 22, 22, 22, 25, 28, 31, 34, 35, 38, 38, 41, 44, 47, 50, 53, 56, 56, 59, 62, 65, 68, 71, 74, 75, 78, 81, 84, 87, 90, 93, 94],
  },
];

/** The one shown first: the first of the two trebles. */
export const LEGEND_FIRST = 1;
