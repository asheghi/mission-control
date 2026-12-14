import type { LabelRow } from "../../db/repositories/labels";
import type { LabelDto } from "./types";

export function toLabelDto(row: LabelRow): LabelDto {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    createdAt: row.created_at,
  };
}
