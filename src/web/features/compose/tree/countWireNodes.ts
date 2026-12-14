import type { WireNode } from "../types";

export function countWireNodes(nodes: readonly WireNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countWireNodes(node.children), 0);
}
