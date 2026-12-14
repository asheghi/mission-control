import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";
import { getLabelById } from "./getLabelById";

export function updateLabel(
  db: Database,
  id: number,
  changes: { readonly name?: string; readonly color?: string },
): LabelRow | null {
  const sets: string[] = [];
  const params: string[] = [];
  if (changes.name !== undefined) {
    sets.push("name = ?");
    params.push(changes.name);
  }
  if (changes.color !== undefined) {
    sets.push("color = ?");
    params.push(changes.color);
  }
  if (sets.length === 0) return getLabelById(db, id);
  const row = db
    .query(`UPDATE labels SET ${sets.join(", ")} WHERE id = ? RETURNING id, name, color, created_at`)
    .get(...params, id);
  return (row as LabelRow | null) ?? null;
}
