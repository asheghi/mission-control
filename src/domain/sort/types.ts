import type { ITEM_SORT_FIELDS } from "./ITEM_SORT_FIELDS";

export type ItemSortField = (typeof ITEM_SORT_FIELDS)[number];

export interface ItemSort {
  readonly field: ItemSortField;
  readonly descending: boolean;
}
