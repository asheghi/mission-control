export interface HistoryRow {
  readonly id: number;
  readonly item_id: number;
  readonly actor_id: number;
  readonly field: string;
  readonly old_value: string | null;
  readonly new_value: string | null;
  readonly created_at: string;
}

/** History row joined with the actor's display name. */
export interface HistoryJoinedRow extends HistoryRow {
  readonly actor_name: string;
}
