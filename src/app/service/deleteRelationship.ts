import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { deleteItemLink } from "../../db/repositories/item-links/deleteItemLink";
import { getItemLinkById } from "../../db/repositories/item-links/getItemLinkById";
import { appendRelationshipHistory } from "./appendRelationshipHistory";
import { buildDetail } from "./buildDetail";
import { inverseRelationship } from "./inverseRelationship";
import { relationshipNameFor } from "./relationshipNameFor";
import type { ItemDetailDto, ServiceContext } from "./types";

const deleteItemRelationshipInputSchema = z.strictObject({
  relationshipId: positiveIdSchema,
});

export function deleteRelationship(ctx: ServiceContext, actor: Actor, itemId: number, input: unknown): ItemDetailDto {
  const { db } = ctx;
  parseInput(positiveIdSchema, itemId);
  const parsed = parseInput(deleteItemRelationshipInputSchema, input);
  const now = ctx.clock.now();
  const otherItemId = writeTransaction(db, () => {
    const link = getItemLinkById(db, parsed.relationshipId);
    if (link === null || (link.source_item_id !== itemId && link.target_item_id !== itemId)) {
      throw new NotFoundError("relationship", parsed.relationshipId);
    }
    const otherId = link.source_item_id === itemId ? link.target_item_id : link.source_item_id;
    const currentName = relationshipNameFor(link, itemId);
    if (!deleteItemLink(db, link.id)) throw new NotFoundError("relationship", link.id);
    appendRelationshipHistory(db, actor.participantId, itemId, "relationship.removed", currentName, otherId, now);
    appendRelationshipHistory(
      db,
      actor.participantId,
      otherId,
      "relationship.removed",
      inverseRelationship(currentName),
      itemId,
      now,
    );
    return otherId;
  });
  ctx.events?.publish("item.updated", itemId);
  ctx.events?.publish("item.updated", otherItemId);
  return buildDetail(db, itemId);
}
