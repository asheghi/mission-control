import { describeActivity } from "./describeActivity";
import type { ActivityEntry } from "./types";

/** The whole sentence as plain text (used for accessible names and tests). */
export function activityText(entry: ActivityEntry, currentYear?: number): string {
  const sentence = describeActivity(entry, currentYear);
  return [entry.actorName, sentence.action, `#${entry.itemId} ${entry.itemTitle}`, sentence.detail].filter((part) => part !== null && part !== "").join(" ");
}
