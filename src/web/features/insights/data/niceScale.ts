/**
 * A "nice" y-axis for counts: a rounded top at or above `max` and evenly
 * spaced integer ticks from 0 (inclusive) to the top (inclusive).
 */
export function niceScale(max: number, targetTicks = 4): { readonly top: number; readonly ticks: readonly number[] } {
  const value = Number.isFinite(max) && max > 0 ? max : 0;
  if (value === 0) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const rough = value / Math.max(1, targetTicks);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough && Number.isInteger(candidate)) ?? Math.ceil(rough));
  const top = Math.ceil(value / step) * step;
  const ticks: number[] = [];
  for (let tick = 0; tick <= top; tick += step) ticks.push(tick);
  return { top, ticks };
}
