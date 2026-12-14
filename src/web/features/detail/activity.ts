import type { DetailComment, DetailHistoryEntry } from "./types";

/** The glyph family a history line is drawn with. */
export type HistoryKind =
  | "created"
  | "title"
  | "body"
  | "status"
  | "priority"
  | "type"
  | "assignee"
  | "label"
  | "parent"
  | "link"
  | "due"
  | "estimate"
  | "order"
  | "other";

/**
 * One history entry as a sentence: `<actor> <verb> [from → to]`.
 *
 * `from`/`to` are display values (already labelled), shown as quiet chips so
 * the reader can scan the change; either may be null when the sentence alone
 * carries the meaning ("cleared the due date").
 */
export interface HistoryDescription {
  readonly kind: HistoryKind;
  readonly verb: string;
  readonly from: string | null;
  readonly to: string | null;
  /**
   * Bookkeeping a person does not need in the activity feed (backlog
   * reordering). It stays in the full History tab, which is the audit trail.
   */
  readonly quiet: boolean;
}

/** One row of the merged activity feed. */
export type ActivityEntry =
  | { readonly kind: "comment"; readonly key: string; readonly at: number; readonly comment: DetailComment }
  | { readonly kind: "event"; readonly key: string; readonly at: number; readonly entry: DetailHistoryEntry; readonly description: HistoryDescription };

export interface ChildProgress {
  readonly done: number;
  readonly total: number;
  /** 0-100, rounded down so "almost done" never reads as 100%. */
  readonly percent: number;
}
