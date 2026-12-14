import type { HistoryJoinedRow } from "../../db/repositories/history";
import type { HistoryEntryDto } from "./types";

export function toHistoryEntryDto(row: HistoryJoinedRow): HistoryEntryDto {
  return {
    id: row.id,
    itemId: row.item_id,
    actorId: row.actor_id,
    actorName: row.actor_name,
    field: row.field,
    oldValue: row.old_value,
    newValue: row.new_value,
    createdAt: row.created_at,
  };
}
