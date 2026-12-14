import { z } from "zod";
import { measureWorkTree } from "./measureWorkTree";
import { WORK_TREE_LIMITS } from "./WORK_TREE_LIMITS";
import { workTreeNodeSchema } from "./workTreeNodeSchema";

/** A non-empty forest of work items, bounded in size and nesting. */
export const workTreeSchema = z
  .array(workTreeNodeSchema)
  .min(1)
  .superRefine((nodes, ctx) => {
    const { count, depth } = measureWorkTree(nodes);
    if (count > WORK_TREE_LIMITS.maxItems) {
      ctx.addIssue({ code: "custom", message: `At most ${String(WORK_TREE_LIMITS.maxItems)} items can be created at once.` });
    }
    if (depth > WORK_TREE_LIMITS.maxDepth) {
      ctx.addIssue({ code: "custom", message: `Items can be nested at most ${String(WORK_TREE_LIMITS.maxDepth)} levels deep.` });
    }
  });
