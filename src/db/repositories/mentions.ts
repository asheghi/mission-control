export interface MentionRow {
  readonly id: number;
  readonly item_id: number;
  readonly comment_id: number | null;
  readonly participant_id: number;
  readonly created_at: string;
}
