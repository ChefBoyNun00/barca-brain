/**
 * Whether this visitor asked for less motion, on their device or with "Stop motion" on
 * /accessibility (data-calm). Every script that animates asks here, and nowhere else.
 */
export const prefersCalm = (): boolean =>
  document.documentElement.hasAttribute("data-calm") ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
