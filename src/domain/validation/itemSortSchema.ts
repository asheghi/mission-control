import { z } from "zod";
import { ITEM_SORT_FIELDS } from "../sort/ITEM_SORT_FIELDS";
import { parseItemSort } from "../sort/parseItemSort";

export const itemSortSchema = z
  .string()
  .refine((value) => parseItemSort(value) !== null, `Use one of ${ITEM_SORT_FIELDS.join(", ")}, optionally prefixed with "-" for descending.`);
