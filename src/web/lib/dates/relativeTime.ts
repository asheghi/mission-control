const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** "3 minutes ago", "yesterday", … for an ISO instant. */
export function relativeTime(instant: string, now: number = Date.now()): string {
  const seconds = Math.round((Date.parse(instant) - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return "just now";
  if (abs < 3600) return RELATIVE.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return RELATIVE.format(Math.round(seconds / 3600), "hour");
  if (abs < 86_400 * 30) return RELATIVE.format(Math.round(seconds / 86_400), "day");
  if (abs < 86_400 * 365) return RELATIVE.format(Math.round(seconds / (86_400 * 30)), "month");
  return RELATIVE.format(Math.round(seconds / (86_400 * 365)), "year");
}
