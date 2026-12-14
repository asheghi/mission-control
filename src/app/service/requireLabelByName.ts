import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { getLabelByName } from "../../db/repositories/labels/getLabelByName";
import type { LabelRow } from "../../db/repositories/labels";

export function requireLabelByName(db: Database, name: string): LabelRow {
  const row = getLabelByName(db, name);
  if (row === null) throw new NotFoundError("label", name);
  return row;
}
