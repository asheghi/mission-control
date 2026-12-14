import type { WorkItemType } from "../../../../domain/types";

/** `any` = no filter; `me` and `none` are resolved against the signed-in user. */
export type AssigneeFilter = "any" | "me" | "none" | number;

export interface BoardFilters {
  readonly query: string;
  readonly assignee: AssigneeFilter;
  readonly type: WorkItemType | "any";
  /** Label id, or `any`. */
  readonly label: number | "any";
}
