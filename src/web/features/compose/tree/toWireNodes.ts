import type { ReviewNode, WireNode } from "../types";

/**
 * The selected part of the tree, ready to post. A deselected item drops its
 * whole subtree, matching what the review shows.
 */
export function toWireNodes(nodes: readonly ReviewNode[]): WireNode[] {
  return nodes
    .filter((node) => node.included && node.title.trim() !== "")
    .map((node) => ({
      title: node.title.trim(),
      body: node.body,
      type: node.type,
      priority: node.priority,
      estimate: node.estimate,
      labels: node.labels,
      children: toWireNodes(node.children),
    }));
}
