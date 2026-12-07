// How the app moves. One place to make everything calmer or livelier.

export const MOTION = {
  /** Largest tilt of a card under the pointer, in degrees. Subtle on purpose. */
  cardTiltDegrees: 5,
} as const;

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
