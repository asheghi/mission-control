import type { DetailItem, DetailParticipant } from "../types";
import type { FieldPatch } from "../reconciliation";

/** Apply a patch to the fields it actually carries, leaving the rest untouched. */
export function withFields(item: DetailItem, patch: FieldPatch, participants: readonly DetailParticipant[]): DetailItem {
  let next = item;
  if (patch.status !== undefined) next = { ...next, status: patch.status };
  if (patch.type !== undefined) next = { ...next, type: patch.type };
  if (patch.priority !== undefined) next = { ...next, priority: patch.priority };
  if (patch.dueDate !== undefined) next = { ...next, dueDate: patch.dueDate };
  if (patch.estimate !== undefined) next = { ...next, estimate: patch.estimate };
  if (patch.assigneeId !== undefined) {
    const assignee = patch.assigneeId === null
      ? null
      : participants.find((participant) => participant.id === patch.assigneeId) ?? null;
    next = { ...next, assignee };
  }
  return next;
}
