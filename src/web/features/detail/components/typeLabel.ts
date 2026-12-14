import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";

/**
 * The label for a work-item type, tolerating a value the domain has no label
 * for. A type the server sends that this build does not know is still shown
 * verbatim rather than rendered as `undefined`.
 */
export function typeLabel(type: string): string {
  return (WORK_ITEM_TYPE_LABELS as Readonly<Record<string, string>>)[type] ?? type;
}
