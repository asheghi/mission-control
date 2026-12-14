export interface CommentRow {
  readonly id: number;
  readonly item_id: number;
  readonly author_id: number;
  readonly body: string;
  readonly created_at: string;
  readonly edited_at?: string | null;
}

/** Comment row joined with author identity. */
export interface CommentJoinedRow extends CommentRow {
  readonly author_name: string;
  readonly author_kind: "human" | "agent";
}
