import type { ReviewNode, WireNode } from "../types";

/** Gives every drafted item a stable key and selects it. */
export function toReviewNodes(nodes: readonly WireNode[], prefix = "n"): ReviewNode[] {
  return nodes.map((node, index) => {
    const key = `${prefix}-${String(index)}`;
    return { ...node, key, included: true, children: toReviewNodes(node.children, key) };
  });
}
