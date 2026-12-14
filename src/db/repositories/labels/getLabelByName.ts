import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";

export function getLabelByName(db: Database, name: string): LabelRow | null {
  const row = db.query("SELECT id, name, color, created_at FROM labels WHERE name = ?").get(name);
  return (row as LabelRow | null) ?? null;
}
