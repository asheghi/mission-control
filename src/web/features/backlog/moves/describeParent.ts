import type { BacklogTargets } from "../types";
import { backlogItemLabel } from "./backlogItemLabel";

export function describeParent(targets: BacklogTargets, parentId: number | null): string {
  if (parentId === null) return "the top level";
  const parent = targets.byId.get(parentId);
  return parent === undefined ? "the top level" : `the children of ${backlogItemLabel(parent)}`;
}
