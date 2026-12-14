import type { DetailComment, DetailHistoryEntry } from "../types";
import type { ActivityEntry } from "../activity";
import { describeHistory } from "./describeHistory";

/**
 * Interleave comments and history, newest first.
 *
 * `visibleComments` is the slice of comments currently disclosed. While older
 * comments are still hidden, history older than the oldest visible comment is
 * hidden too, so "Show older" reveals one coherent stretch of time rather than
 * leaving a wall of stale events under a short thread. Quiet entries and the
 * history of the comment thread itself never appear.
 */
export function buildActivity(
  visibleComments: readonly DetailComment[],
  history: readonly DetailHistoryEntry[],
  olderHidden: boolean,
): readonly ActivityEntry[] {
  const oldestVisible = visibleComments.reduce((oldest, comment) => Math.min(oldest, instant(comment.createdAt)), Number.POSITIVE_INFINITY);
  const entries: ActivityEntry[] = visibleComments.map((comment) => ({
    kind: "comment", key: `c${comment.id}`, at: instant(comment.createdAt), comment,
  }));
  for (const entry of history) {
    const description = describeHistory(entry);
    if (description.quiet) continue;
    const at = instant(entry.createdAt);
    if (olderHidden && at < oldestVisible) continue;
    entries.push({ kind: "event", key: `h${entry.id}`, at, entry, description });
  }
  return entries.sort((left, right) => {
    if (left.at !== right.at) return right.at - left.at;
    // Same instant: a comment reads after the change it explains, so the
    // event sits below it in a newest-first feed; then newest id first.
    if (left.kind !== right.kind) return left.kind === "comment" ? -1 : 1;
    const leftId = left.kind === "comment" ? left.comment.id : left.entry.id;
    const rightId = right.kind === "comment" ? right.comment.id : right.entry.id;
    return rightId - leftId;
  });
}

function instant(iso: string): number {
  const value = Date.parse(iso);
  return Number.isFinite(value) ? value : 0;
}
