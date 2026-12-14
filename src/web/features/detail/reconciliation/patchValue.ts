import type { FieldPatch, FieldName, FieldValue } from "../reconciliation";

/** Read one mutated field off a patch, or undefined when that field is absent. */
export function patchValue(patch: FieldPatch, field: FieldName): FieldValue | undefined {
  if (field === "status") return patch.status;
  if (field === "type") return patch.type;
  if (field === "priority") return patch.priority;
  if (field === "dueDate") return patch.dueDate;
  if (field === "estimate") return patch.estimate;
  return patch.assigneeId;
}
