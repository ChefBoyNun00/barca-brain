// What a chart popup says, written by the server into a data-tip attribute and drawn by
// TipLayer in the visitor's language. Names, dates and scores travel raw so the client can
// show them in Hebrew or English; labels travel as dictionary keys.

import type { TextKey, TextVars } from "@/i18n/dictionary";

export type TipPayload = {
  /** A club: shown as "vs <club>" in the heading. */
  team?: string;
  /** A player: shown in the heading. */
  person?: string;
  /** A match day, ISO. */
  date?: string;
  /** Barça's goals first. */
  score?: [number, number];
  /** A heading from the dictionary, when there is no team or person. */
  title?: TextKey;
  titleVars?: TextVars;
  /** Label and value rows. A string value is a number already formatted, kept left to right; { k } is a word from the dictionary. */
  rows?: [TextKey, string | { k: TextKey }][];
  /** One closing line. */
  note?: TextKey;
  noteVars?: TextVars;
};

/**
 * The attributes that make an element open a popup on hover, focus or tap.
 * `focusable: false` for marks that come in dozens (shots), so the keyboard does not stop on each.
 */
export function tipProps(payload: TipPayload, focusable = true) {
  return focusable ? { "data-tip": JSON.stringify(payload), tabIndex: 0 } : { "data-tip": JSON.stringify(payload) };
}

export const xgText = (value: number) => value.toFixed(2);
