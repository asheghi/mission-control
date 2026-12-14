import { DIFF_MAX_LINE_LENGTH } from "../constants/DIFF_MAX_LINE_LENGTH";
import { DIFF_MAX_RENDERED_LINES } from "../constants/DIFF_MAX_RENDERED_LINES";
import type { DiffOperation } from "../types";
import type { BoundedDiff } from "../helpers";
import { truncateLine } from "./truncateLine";

/**
 * Bound a diff for rendering: clip pathologically long lines and cap the number
 * of operations. The returned `truncated` flag drives an explicit notice, so a
 * shortened view is never presented as the complete change.
 */
export function boundDiff(operations: readonly DiffOperation[]): BoundedDiff {
  let truncated = false;
  const clipped: DiffOperation[] = [];
  for (const operation of operations.slice(0, DIFF_MAX_RENDERED_LINES)) {
    const line = truncateLine(operation.line, DIFF_MAX_LINE_LENGTH);
    if (line !== operation.line) truncated = true;
    clipped.push(line === operation.line ? operation : { type: operation.type, line });
  }
  if (operations.length > clipped.length) truncated = true;
  return { operations: clipped, truncated };
}
