/** Whole-number percentage of `part` in `total`; 0 when there is no total. */
export function percent(part: number, total: number): number {
  if (!(total > 0) || !(part > 0)) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}
