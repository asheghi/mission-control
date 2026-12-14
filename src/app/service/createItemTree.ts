import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import type { WorkTreeNode } from "../../domain/work-tree/types";
import { workTreeSchema } from "../../domain/work-tree/workTreeSchema";
import { insertItem } from "./insertItem";
import type { CreateItemTreeResult, ServiceContext } from "./types";

const createItemTreeInputSchema = z.strictObject({
  parentId: positiveIdSchema.nullable().optional().default(null),
  items: workTreeSchema,
});

/**
 * Creates a whole tree of new items — under `parentId` or at the root — in one
 * transaction: either every item exists afterwards or none does. Siblings keep
 * the order they were given in (each insert appends to its parent's backlog).
 */
export function createItemTree(ctx: ServiceContext, actor: Actor, input: unknown): CreateItemTreeResult {
  const { db } = ctx;
  const parsed = parseInput(createItemTreeInputSchema, input);
  const now = ctx.clock.now();
  const created: { id: number; parentId: number | null; title: string }[] = [];
  const insertLevel = (nodes: readonly WorkTreeNode[], parentId: number | null): number[] =>
    nodes.map((node) => {
      const id = insertItem(db, actor, { ...node, parentId }, now);
      created.push({ id, parentId, title: node.title });
      insertLevel(node.children, id);
      return id;
    });
  const rootIds = writeTransaction(db, () => insertLevel(parsed.items, parsed.parentId));
  for (const item of created) ctx.events?.publish("item.created", item.id);
  return { rootIds, items: created };
}
