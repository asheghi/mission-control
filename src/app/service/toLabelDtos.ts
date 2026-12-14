import type { LabelRow } from "../../db/repositories/labels";
import { toLabelDto } from "../dto/toLabelDto";
import type { LabelDto } from "../dto/types";

export function toLabelDtos(rows: readonly LabelRow[]): LabelDto[] {
  return rows.map(toLabelDto);
}
