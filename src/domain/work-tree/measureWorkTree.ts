import type { WorkTreeNode } from "./types";

/** Total items and deepest level (1 = top level) of a forest. */
export function measureWorkTree(nodes: readonly WorkTreeNode[]): { readonly count: number; readonly depth: number } {
  let count = 0;
  let depth = 0;
  const walk = (level: readonly WorkTreeNode[], at: number): void => {
    for (const node of level) {
      count += 1;
      depth = Math.max(depth, at);
      walk(node.children, at + 1);
    }
  };
  walk(nodes, 1);
  return { count, depth };
}
