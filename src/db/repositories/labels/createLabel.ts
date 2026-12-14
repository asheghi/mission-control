import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";

export function createLabel(
  db: Database,
  input: { readonly name: string; readonly color: string; readonly createdAt: string },
): LabelRow {
  const row = db
    .query("INSERT INTO labels (name, color, created_at) VALUES (?, ?, ?) RETURNING id, name, color, created_at")
    .get(input.name, input.color, input.createdAt);
  return row as LabelRow;
}
