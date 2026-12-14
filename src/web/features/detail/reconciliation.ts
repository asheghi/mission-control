import type { DetailItem, DetailLabel } from "./types";

/** The item fields the detail view mutates one at a time. */
export type FieldName = "status" | "type" | "priority" | "assigneeId" | "dueDate" | "estimate";

/** The item value a field's intent maps onto (`assigneeId` → `assignee`). */
export type FieldValue = number | string | null;

export interface FieldPatch {
  readonly status?: DetailItem["status"];
  readonly type?: DetailItem["type"];
  readonly priority?: DetailItem["priority"];
  readonly assigneeId?: number | null;
  readonly dueDate?: string | null;
  readonly estimate?: number | null;
}

export interface AcceptedItemPatch extends FieldPatch {
  readonly title?: string;
  readonly body?: string;
  readonly labels?: readonly DetailLabel[];
}

/** One accepted mutation, keyed by kind. */
export interface MutationMark {
  readonly kind: "item" | "comment";
  readonly generation: number;
}
