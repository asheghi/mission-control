import type { Database } from "bun:sqlite";
import { createItem } from "../../../src/db/repositories/items/createItem";
import type { Priority, WorkItemType, WorkStatus } from "../../../src/domain/types";

export function makeItem(
  db: Database,
  creatorId: number,
  overrides: {
    readonly title?: string;
    readonly body?: string;
    readonly status?: WorkStatus;
    readonly priority?: Priority;
    readonly assigneeId?: number | null;
    readonly createdAt?: string;
    readonly updatedAt?: string;
    readonly closedAt?: string | null;
    readonly parentId?: number | null;
    readonly workItemType?: WorkItemType;
  } = {},
) {
  return createItem(db, {
    title: overrides.title ?? "Item",
    body: overrides.body ?? "",
    status: overrides.status ?? "todo",
    priority: overrides.priority ?? 2,
    assigneeId: overrides.assigneeId ?? null,
    createdBy: creatorId,
    createdAt: overrides.createdAt ?? "2026-01-01T00:00:00.000Z",
    updatedAt: overrides.updatedAt ?? overrides.createdAt ?? "2026-01-01T00:00:00.000Z",
    closedAt: overrides.closedAt ?? null,
    parentId: overrides.parentId ?? null,
    workItemType: overrides.workItemType ?? "user_story",
  });
}
