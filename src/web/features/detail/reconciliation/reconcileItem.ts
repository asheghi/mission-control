import type { DetailItem, DetailParticipant } from "../types";
import type { FieldName, FieldValue } from "../reconciliation";
import { FIELD_NAMES } from "./FIELD_NAMES";
import { reapplyIntent } from "./reapplyIntent";

/** Re-apply all pending quick-field intents over a server-authored payload. */
export function reconcileItem(
  item: DetailItem,
  intents: ReadonlyMap<FieldName, FieldValue | undefined>,
  participants: readonly DetailParticipant[],
): DetailItem {
  let next = item;
  for (const field of FIELD_NAMES) {
    next = reapplyIntent(next, field, intents.get(field), participants);
  }
  return next;
}
