import type { StoredItemLinkKind } from "../../domain/types";

export interface ItemLinkRow {
  readonly id: number;
  readonly kind: StoredItemLinkKind;
  readonly source_item_id: number;
  readonly target_item_id: number;
  readonly created_by: number;
  readonly created_at: string;
}
