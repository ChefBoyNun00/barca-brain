import type { TextKey } from "@/i18n/dictionary";
import { FOTMOB_SHOWN } from "./match-room";

/**
 * inBar: shown right in the header (and the phone's link row), not only in the full menu.
 * fotmob: built from FotMob's data, so hidden while FOTMOB_SHOWN is off.
 */
export type Section = { href: string; label: TextKey; also?: string[]; inBar?: boolean; fotmob?: boolean };

/**
 * Every page, in order. The header, the full menu, the footer and swiping between pages all read
 * this one list, so they can never disagree. Add or move a page here.
 */
const ALL_SECTIONS: Section[] = [
  { href: "/", label: "nav.home", inBar: true },
  { href: "/news", label: "nav.news", inBar: true },
  { href: "/today", label: "nav.today" },
  { href: "/insights", label: "nav.insights", inBar: true, fotmob: true },
  { href: "/matches", label: "nav.matches", inBar: true },
  { href: "/table", label: "nav.table", also: ["/season"], inBar: true },
  { href: "/squad", label: "nav.squad", inBar: true },
  { href: "/club", label: "nav.club", inBar: true },
  { href: "/ask", label: "nav.ask" },
];

export const SECTIONS: Section[] = ALL_SECTIONS.filter((section) => FOTMOB_SHOWN || !section.fotmob);
