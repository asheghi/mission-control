import type { Database } from "bun:sqlite";
import type { HistoryRow } from "../history";

export function appendHistory(
  db: Database,
  input: {
    readonly itemId: number;
    readonly actorId: number;
    readonly field: string;
    readonly oldValue: string | null;
    readonly newValue: string | null;
    readonly createdAt: string;
  },
): HistoryRow {
  const row = db
    .query(
      "INSERT INTO history (item_id, actor_id, field, old_value, new_value, created_at) VALUES (?, ?, ?, ?, ?, ?) " +
        "RETURNING id, item_id, actor_id, field, old_value, new_value, created_at",
    )
    .get(input.itemId, input.actorId, input.field, input.oldValue, input.newValue, input.createdAt);
  return row as HistoryRow;
}
