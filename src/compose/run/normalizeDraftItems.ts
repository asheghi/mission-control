import type { Priority, WorkItemType } from "../../domain/types";
import { WORK_ITEM_TYPES } from "../../domain/types/WORK_ITEM_TYPES";
import type { WorkTreeNode } from "../../domain/work-tree/types";
import { WORK_TREE_LIMITS } from "../../domain/work-tree/WORK_TREE_LIMITS";

const TITLE_MAX = 256;
const BODY_MAX = 20_000;

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function typeOf(raw: unknown, hasParent: boolean): WorkItemType {
  const value = typeof raw === "string" ? raw.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  const type = (WORK_ITEM_TYPES as readonly string[]).includes(value) ? (value as WorkItemType) : (hasParent ? "task" : "user_story");
  // A task always needs a parent; at the root it becomes a story.
  return type === "task" && !hasParent ? "user_story" : type;
}

function priorityOf(raw: unknown): Priority {
  return raw === 0 || raw === 1 || raw === 2 || raw === 3 ? raw : 2;
}

function estimateOf(raw: unknown): number | null {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= 999 ? raw : null;
}

/**
 * Turns an agent's answer into a valid tree, leniently: a model that writes a
 * 300-character title, an unknown type, or a label the board lacks still yields
 * a usable draft. Untitled items are dropped, and the tree is cut at the
 * board's size and depth limits. `labels` maps lower-case name → board name.
 */
export function normalizeDraftItems(raw: unknown, labels: ReadonlyMap<string, string>, underParent: boolean): WorkTreeNode[] {
  let budget: number = WORK_TREE_LIMITS.maxItems;
  const level = (value: unknown, depth: number, hasParent: boolean): WorkTreeNode[] => {
    if (!Array.isArray(value) || depth > WORK_TREE_LIMITS.maxDepth) return [];
    const nodes: WorkTreeNode[] = [];
    for (const entry of value) {
      const item = record(entry);
      const title = typeof item?.title === "string" ? item.title.trim().slice(0, TITLE_MAX) : "";
      if (item === null || title === "" || budget === 0) continue;
      budget -= 1;
      const names = Array.isArray(item.labels) ? item.labels : [];
      const known = names.map((name) => (typeof name === "string" ? labels.get(name.trim().toLowerCase()) : undefined));
      nodes.push({
        title,
        body: typeof item.body === "string" ? item.body.trim().slice(0, BODY_MAX) : "",
        type: typeOf(item.type, hasParent),
        priority: priorityOf(item.priority),
        estimate: estimateOf(item.estimate),
        labels: [...new Set(known.filter((name): name is string => name !== undefined))].slice(0, 20),
        children: level(item.children, depth + 1, true),
      });
    }
    return nodes;
  };
  return level(raw, 1, underParent);
}
