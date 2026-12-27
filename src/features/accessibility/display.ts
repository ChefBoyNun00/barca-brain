// The visitor's display options: what is saved, and how it is put on the page. No React here, so
// the script that runs before the first paint and the options panel share one definition.

import { z } from "zod";
import {
  DISPLAY_STORAGE_KEY,
  DISPLAY_SWITCHES,
  DISPLAY_VERSION,
  LARGE_TEXT_FROM,
  TEXT_SIZES,
} from "@/config/accessibility";
import type { DisplaySwitch, TextSize } from "@/config/accessibility";

export type DisplayOptions = { text: TextSize } & Record<DisplaySwitch, boolean>;

export const DEFAULT_DISPLAY: DisplayOptions = {
  text: 100,
  contrast: false,
  calm: false,
  underline: false,
  spacing: false,
};

const DisplaySchema = z.object({
  version: z.literal(DISPLAY_VERSION),
  text: z.literal(TEXT_SIZES),
  contrast: z.boolean(),
  calm: z.boolean(),
  underline: z.boolean(),
  spacing: z.boolean(),
});

/** What was saved, or the defaults when nothing usable was. */
export function parseDisplay(saved: string | null): DisplayOptions {
  if (!saved) return DEFAULT_DISPLAY;
  try {
    const { text, contrast, calm, underline, spacing } = DisplaySchema.parse(JSON.parse(saved));
    return { text, contrast, calm, underline, spacing };
  } catch {
    return DEFAULT_DISPLAY;
  }
}

export const serializeDisplay = (options: DisplayOptions): string =>
  JSON.stringify({ version: DISPLAY_VERSION, ...options });

/** Puts the options on <html>. The script below does the same thing before the first paint. */
export function applyDisplay(root: HTMLElement, options: DisplayOptions) {
  root.style.fontSize = options.text === 100 ? "" : `${options.text}%`;
  root.toggleAttribute("data-large", options.text >= LARGE_TEXT_FROM);
  for (const name of DISPLAY_SWITCHES) root.toggleAttribute(`data-${name}`, options[name]);
}

/**
 * Runs in <head> before anything is drawn, so a page never flashes in the wrong size or colours.
 * Only our own constants go into it; the saved value is checked against them, never written out.
 */
export const DISPLAY_SCRIPT = `try{var r=document.documentElement,o=JSON.parse(localStorage.getItem(${JSON.stringify(DISPLAY_STORAGE_KEY)}));if(o&&o.version===${DISPLAY_VERSION}){if(o.text!==100&&${JSON.stringify(TEXT_SIZES)}.indexOf(o.text)>-1){r.style.fontSize=o.text+"%";if(o.text>=${LARGE_TEXT_FROM})r.setAttribute("data-large","")}${JSON.stringify(DISPLAY_SWITCHES)}.forEach(function(n){if(o[n]===true)r.setAttribute("data-"+n,"")})}}catch(e){}`;
