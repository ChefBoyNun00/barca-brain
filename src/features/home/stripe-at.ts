/**
 * Which stripe of the season shirt is under the finger. The shirt runs left to right in Hebrew too
 * (see the timeline rules in globals.css), so positions always count from the left edge.
 */
export function stripeAt(clientX: number, box: { left: number; width: number }, count: number): number {
  if (box.width <= 0 || count <= 0) return 0;
  const along = (clientX - box.left) / box.width;
  return Math.min(count - 1, Math.max(0, Math.floor(along * count)));
}
