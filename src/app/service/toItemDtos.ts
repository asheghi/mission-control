import type { Database } from "bun:sqlite";
import type { ItemJoinedRow } from "../../db/repositories/items";
import { labelsForItems } from "../../db/repositories/labels/labelsForItems";
import { toItemDto } from "../dto/toItemDto";
import type { ItemDto } from "../dto/types";
import { toLabelDtos } from "./toLabelDtos";

/** Map joined rows to DTOs, attaching each item's labels in one query. */
export function toItemDtos(db: Database, rows: readonly ItemJoinedRow[]): ItemDto[] {
  const labelMap = labelsForItems(db, rows.map((row) => row.id));
  return rows.map((row) => toItemDto(row, toLabelDtos(labelMap.get(row.id) ?? [])));
}
