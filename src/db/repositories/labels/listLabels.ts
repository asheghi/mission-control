import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";

export function listLabels(db: Database): LabelRow[] {
  const rows = db.query("SELECT id, name, color, created_at FROM labels ORDER BY name").all();
  return rows as LabelRow[];
}
