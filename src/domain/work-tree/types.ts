import type { Priority, WorkItemType } from "../types";

/**
 * One proposed work item and the items nested under it. The same shape carries
 * an agent's draft to the browser and the reviewed tree back to the server.
 */
export interface WorkTreeNode {
  readonly title: string;
  readonly body: string;
  readonly type: WorkItemType;
  readonly priority: Priority;
  readonly estimate: number | null;
  readonly labels: readonly string[];
  readonly children: readonly WorkTreeNode[];
}
