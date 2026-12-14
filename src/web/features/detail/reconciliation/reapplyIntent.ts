import type { DetailItem, DetailParticipant } from "../types";
import type { FieldName, FieldValue } from "../reconciliation";
import { withFields } from "./withFields";

/** Re-apply one field's latest local intent over an authoritative item. */
export function reapplyIntent(
  item: DetailItem,
  field: FieldName,
  intent: FieldValue | undefined,
  participants: readonly DetailParticipant[],
): DetailItem {
  if (intent === undefined) return item;
  if (field === "status") return { ...item, status: intent as DetailItem["status"] };
  if (field === "type") return { ...item, type: intent as DetailItem["type"] };
  if (field === "priority") return { ...item, priority: intent as DetailItem["priority"] };
  if (field === "dueDate") return { ...item, dueDate: intent as string | null };
  if (field === "estimate") return { ...item, estimate: intent as number | null };
  return withFields(item, { assigneeId: intent as number | null }, participants);
}
