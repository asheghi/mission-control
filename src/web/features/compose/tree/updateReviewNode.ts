import type { ReviewNode } from "../types";

/** Returns the tree with one item (found by key) patched. */
export function updateReviewNode(nodes: readonly ReviewNode[], key: string, patch: Partial<Omit<ReviewNode, "key" | "children">>): ReviewNode[] {
  return nodes.map((node) => {
    if (node.key === key) return { ...node, ...patch };
    if (!key.startsWith(`${node.key}-`)) return node;
    return { ...node, children: updateReviewNode(node.children, key, patch) };
  });
}
