/** Width of a bar as a CSS percentage of `max`; a non-zero value never vanishes. */
export function barWidth(value: number, max: number, minVisible = 2): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.max(minVisible, Math.min(100, (value / max) * 100));
}
