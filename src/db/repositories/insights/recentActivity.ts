import type { Database } from "bun:sqlite";
import type { ActivityRow } from "../insights";

/** The newest history rows across the board. */
export function recentActivity(db: Database, limit: number): ActivityRow[] {
  return db
    .query(
      "SELECT h.id, h.item_id, i.title AS item_title, h.actor_id, p.name AS actor_name, h.field, " +
        "h.old_value, h.new_value, h.created_at FROM history h " +
        "JOIN items i ON i.id = h.item_id JOIN participants p ON p.id = h.actor_id " +
        "WHERE h.field <> 'backlogPosition' ORDER BY h.created_at DESC, h.id DESC LIMIT ?",
    )
    .all(limit) as ActivityRow[];
}
