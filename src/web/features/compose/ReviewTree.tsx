import type { JSX } from "preact";
import type { ReviewNode } from "./types";
import { ReviewRow } from "./ReviewRow";

interface ReviewTreeProps {
  nodes: readonly ReviewNode[];
  /** True when the whole tree goes under an existing item. */
  underParent: boolean;
  onPatch: (key: string, patch: Partial<Omit<ReviewNode, "key" | "children">>) => void;
}

/** The drafted items, flattened into one list with indentation by depth. */
export function ReviewTree({ nodes, underParent, onPatch }: ReviewTreeProps) {
  const rows: JSX.Element[] = [];
  const walk = (level: readonly ReviewNode[], depth: number, enabled: boolean, hasParent: boolean): void => {
    for (const node of level) {
      rows.push(<ReviewRow key={node.key} node={node} depth={depth} enabled={enabled} hasParent={hasParent} onPatch={onPatch} />);
      walk(node.children, depth + 1, enabled && node.included, true);
    }
  };
  walk(nodes, 0, true, underParent);
  return <ul class="compose-tree" aria-label="Proposed work items">{rows}</ul>;
}
