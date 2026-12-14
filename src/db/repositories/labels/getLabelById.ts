import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";

export function getLabelById(db: Database, id: number): LabelRow | null {
  const row = db.query("SELECT id, name, color, created_at FROM labels WHERE id = ?").get(id);
  return (row as LabelRow | null) ?? null;
}
