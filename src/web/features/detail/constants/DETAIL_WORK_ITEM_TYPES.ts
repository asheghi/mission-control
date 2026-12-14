import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import type { WorkItemType } from "../../../../domain/types";

/**
 * Work-item types offered by the detail view's type control.
 *
 * `WORK_ITEM_TYPES` is re-declared through `satisfies` rather than hand-listed,
 * so a type added to the domain cannot silently go missing from the control.
 */
export const DETAIL_WORK_ITEM_TYPES = WORK_ITEM_TYPES satisfies readonly WorkItemType[];
