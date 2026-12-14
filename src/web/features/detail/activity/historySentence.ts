import type { HistoryDescription } from "../activity";

/** The sentence as plain text, for titles and screen readers. */
export function historySentence(actorName: string, description: HistoryDescription): string {
  const values = description.from !== null && description.to !== null
    ? ` from ${description.from} to ${description.to}`
    : description.to !== null ? ` ${description.to}` : description.from !== null ? ` ${description.from}` : "";
  return `${actorName} ${description.verb}${values}`;
}
