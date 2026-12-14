import type { Database } from "bun:sqlite";
import type { LabelRow } from "../../db/repositories/labels";
import { requireLabelByName } from "./requireLabelByName";

export function resolveLabelNames(db: Database, names: readonly string[]): LabelRow[] {
  const byId = new Map<number, LabelRow>();
  for (const name of names) {
    const row = requireLabelByName(db, name);
    byId.set(row.id, row);
  }
  return [...byId.values()];
}
