import { isRecord } from "../api/isRecord";
import type { CardMeta } from "./types";

/**
 * Presentation facts for a board card: how many comments it has (with the
 * accessible label) and whether the assignee is an agent. Counts are data —
 * a card with no comments must not claim one, and a malformed count must not
 * render as NaN.
 */
export function cardMeta(item: unknown): CardMeta {
  const rawCount = isRecord(item) ? item["commentCount"] : undefined;
  const count = typeof rawCount === "number" && Number.isFinite(rawCount) ? Math.max(0, Math.trunc(rawCount)) : 0;
  const assignee = isRecord(item) ? item["assignee"] : undefined;
  const isAgent = isRecord(assignee) && assignee["kind"] === "agent";
  const title = isRecord(assignee) && typeof assignee["name"] === "string" ? assignee["name"] : "";
  return {
    commentCount: count,
    commentText: count === 0 ? "" : String(count),
    commentLabel: count === 1 ? "1 comment" : `${count} comments`,
    isAgent,
    agentLabel: isAgent ? `Assigned to agent ${title}` : "",
  };
}
