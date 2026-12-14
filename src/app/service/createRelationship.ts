import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { itemRelationshipNameSchema } from "../../domain/validation/itemRelationshipNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { getItemById } from "../../db/repositories/items/getItemById";
import { createItemLink } from "../../db/repositories/item-links/createItemLink";
import { appendRelationshipHistory } from "./appendRelationshipHistory";
import { buildDetail } from "./buildDetail";
import { inverseRelationship } from "./inverseRelationship";
import { relationshipStorage } from "./relationshipStorage";
import type { ItemDetailDto, ServiceContext } from "./types";

const createItemRelationshipInputSchema = z.strictObject({
  name: itemRelationshipNameSchema,
  itemId: positiveIdSchema,
});

export function createRelationship(ctx: ServiceContext, actor: Actor, itemId: number, input: unknown): ItemDetailDto {
  const { db } = ctx;
  parseInput(positiveIdSchema, itemId);
  const parsed = parseInput(createItemRelationshipInputSchema, input);
  const source = getItemById(db, itemId);
  if (source === null) throw new NotFoundError("item", itemId);
  if (getItemById(db, parsed.itemId) === null) throw new NotFoundError("item", parsed.itemId);
  const stored = relationshipStorage(parsed.name, itemId, parsed.itemId);
  const now = ctx.clock.now();
  writeTransaction(db, () => {
    createItemLink(db, {
      kind: stored.kind,
      sourceItemId: stored.sourceItemId,
      targetItemId: stored.targetItemId,
      createdBy: actor.participantId,
      createdAt: now,
    });
    appendRelationshipHistory(db, actor.participantId, itemId, "relationship.added", parsed.name, parsed.itemId, now);
    appendRelationshipHistory(
      db,
      actor.participantId,
      parsed.itemId,
      "relationship.added",
      inverseRelationship(parsed.name),
      itemId,
      now,
    );
  });
  ctx.events?.publish("item.updated", itemId);
  ctx.events?.publish("item.updated", parsed.itemId);
  return buildDetail(db, itemId);
}
