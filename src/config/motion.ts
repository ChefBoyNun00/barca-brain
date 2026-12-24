// How the app moves. One place to make everything calmer or livelier.

export const MOTION = {
  /** Largest tilt of a card under the pointer, in degrees. Subtle on purpose. */
  cardTiltDegrees: 5,
} as const;

/**
 * Once the loading screen shows, how long it stays at least: the crest locks together after 1.1 s
 * (.crest-build in premium.css), and then has a moment to be seen.
 */
export const LOADER_HOLD_MS = 1950;

/** Back on a page seen before, the crest is whole at once: just long enough not to be a flash. */
export const LOADER_AGAIN_MS = 700;

/** Then the crest opens and lets the page through (.loader-curtain in premium.css). */
export const LOADER_EXIT_MS = 600;

/** The opening screen's crest waits this long at most for its pictures, then flies anyway. */
export const INTRO_PICTURES_MS = 4000;

/** The opening screen waits this long at most for a slow page, then lets go of the window. */
export const INTRO_MAX_MS = 8000;

/**
 * A Hebrew reader's page waits hidden until its words have switched. If the app has not even started
 * after this long, and nothing is still loading, the English page shows instead (layout.tsx).
 */
export const APP_START_MS = 2500;

/** Swiping sideways between the main pages on a phone (src/components/PageTransition.tsx). */
export const SWIPE = {
  /** Finger travel before we decide it is a sideways swipe and not a scroll or a tap. */
  lockPx: 12,
  /** Sideways travel must beat up-and-down travel by this much, so a sloppy scroll never counts. */
  lockRatio: 1.5,
  /** Let go past this share of the screen and the page changes... */
  commitShare: 0.3,
  /** ...or let go sooner with a quick flick: at least this far and this fast (px per ms). */
  flickPx: 40,
  flickSpeed: 0.4,
  /** Speed is measured over the last stretch of the swipe, so a pause before letting go counts. */
  speedWindowMs: 100,
  /** The screen's edges belong to the phone's own back gesture. */
  edgePx: 28,
  /** With no page on that side, the page moves only this share of the finger's travel. */
  resistance: 0.2,
  /** Sliding away after a swipe, or back into place after one that fell short. */
  settleMs: 220,
} as const;
