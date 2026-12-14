import { ValidationError } from "../../../domain/errors/ValidationError";
import type { WorkItemType } from "../../../domain/types";
import { isWorkItemType } from "./isWorkItemType";
import { WORK_ITEM_TYPES } from "./WORK_ITEM_TYPES";

/**
 * Rejects anything that could not have come from a validated caller. The
 * repository is the last gate before the CHECK constraints, so a bad value
 * surfaces as a domain error instead of a raw constraint failure.
 */
export function requireWorkItemType(type: string): WorkItemType {
  if (!isWorkItemType(type)) {
    throw new ValidationError(
      `Invalid work item type ${JSON.stringify(type)}; expected one of ${WORK_ITEM_TYPES.join(", ")}.`,
    );
  }
  return type;
}
