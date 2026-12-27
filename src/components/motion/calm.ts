/** Whether this visitor asked for less motion. Every script that animates asks here, and nowhere else. */
export const prefersCalm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
