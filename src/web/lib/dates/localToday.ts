// Calendar-date helpers. Due dates are YYYY-MM-DD calendar days, so every
// comparison in this folder is on the user's *local* date, never on UTC instants.
export function localToday(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
