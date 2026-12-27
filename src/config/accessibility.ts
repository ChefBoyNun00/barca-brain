// The display options on /accessibility. Built into the app rather than bought as an overlay
// widget: overlays do not make a site accessible, and the FTC fined one (accessiBe, 2025) for
// saying so. Each option is one attribute on <html>; what it changes is in
// src/features/accessibility/accessibility.css.
// To add a switch: add it to DISPLAY_SWITCHES, its words under "display.<id>" in the dictionary,
// and its rules under html[data-<id>] in that file.

export const DISPLAY_STORAGE_KEY = "barca-brain:display";
/** Raise it if the saved shape changes: an old shape is then ignored and the defaults show. */
export const DISPLAY_VERSION = 1;

/** Percent of the normal text size. Everything is sized in rem, so the whole page follows. */
export const TEXT_SIZES = [100, 115, 130, 150] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

/** From this size on, tight rows are laid out looser (html[data-large] in accessibility.css). */
export const LARGE_TEXT_FROM = 130;

export const DISPLAY_SWITCHES = ["contrast", "calm", "underline", "spacing"] as const;
export type DisplaySwitch = (typeof DISPLAY_SWITCHES)[number];

/** Where the options are on /accessibility, for links to them. */
export const DISPLAY_OPTIONS_ID = "options";
