import type { CreateItemDefaults } from "../lib/bus/createItemDefaults";
import type { Draft } from "./createItemDraft";

export function draftFrom(defaults: CreateItemDefaults): Draft {
  const parentId = defaults.parentId ?? null;
  return {
    title: "",
    body: "",
    type: defaults.type ?? (parentId === null ? "user_story" : "task"),
    status: defaults.status ?? "todo",
    priority: defaults.priority ?? 2,
    assigneeId: defaults.assigneeId ?? null,
    labels: [],
    dueDate: null,
    estimate: null,
    parentId,
  };
}

