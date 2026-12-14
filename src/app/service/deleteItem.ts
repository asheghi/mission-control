import { writeTransaction } from "../../db/database/writeTransaction";
import { ConflictError } from "../../domain/errors/ConflictError";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { deleteItem as deleteItemRow } from "../../db/repositories/items/deleteItem";
import { getItemById } from "../../db/repositories/items/getItemById";
import { listItems } from "../../db/repositories/items/listItems";
import type { ServiceContext } from "./types";

export function deleteItem(ctx: ServiceContext, _actor: Actor, itemId: number): void {
  const { db } = ctx;
  parseInput(positiveIdSchema, itemId);
  if (getItemById(db, itemId) === null) throw new NotFoundError("item", itemId);
  if (listItems(db, { parentId: itemId, limit: 1 }).items.length > 0) {
    throw new ConflictError("Reparent or delete this item's children before deleting it.");
  }
  const deleted = writeTransaction(db, () => deleteItemRow(db, itemId));
  if (!deleted) throw new NotFoundError("item", itemId);
  ctx.events?.publish("item.deleted", itemId);
  // The cascade queued every attachment's object in `blob_deletions`. Without
  // a drain here nothing in the product would ever act on them: a delete is
  // synchronous and its caller has already returned by the time the queue
  // could be worked. Fire-and-forget, because the queue is durable — if this
  // pass fails or the process exits, the rows survive for the next one.
  void ctx.drainBlobDeletions().catch(() => {});
}
