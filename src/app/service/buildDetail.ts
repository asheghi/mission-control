import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { listComments } from "../../db/repositories/comments/listComments";
import { listHistory } from "../../db/repositories/history/listHistory";
import { getItemJoined } from "../../db/repositories/items/getItemJoined";
import { listItems } from "../../db/repositories/items/listItems";
import { listItemLinks } from "../../db/repositories/item-links/listItemLinks";
import { labelsForItems } from "../../db/repositories/labels/labelsForItems";
import { toCommentDto } from "../dto/toCommentDto";
import { toHistoryEntryDto } from "../dto/toHistoryEntryDto";
import { toItemDto } from "../dto/toItemDto";
import type { ItemDto, ItemRelationshipDto } from "../dto/types";
import { relationshipNameFor } from "./relationshipNameFor";
import { toLabelDtos } from "./toLabelDtos";
import type { ItemDetailDto } from "./types";

const DETAIL_COMMENT_LIMIT = 1000;
const DETAIL_HISTORY_LIMIT = 1000;

export function buildDetail(db: Database, itemId: number): ItemDetailDto {
  const row = getItemJoined(db, itemId);
  if (row === null) throw new NotFoundError("item", itemId);
  const parentRow = row.parent_id === null ? null : getItemJoined(db, row.parent_id);
  const childRows = listItems(db, { parentId: itemId, limit: 100_000 }).items;
  const links = listItemLinks(db, itemId);
  const linkedRows = new Map<number, ReturnType<typeof getItemJoined>>();
  for (const link of links) {
    const otherId = link.source_item_id === itemId ? link.target_item_id : link.source_item_id;
    linkedRows.set(otherId, getItemJoined(db, otherId));
  }
  const relatedIds = [
    itemId,
    ...(parentRow === null ? [] : [parentRow.id]),
    ...childRows.map((child) => child.id),
    ...linkedRows.keys(),
  ];
  const labelMap = labelsForItems(db, relatedIds);
  const itemDto = (joined: NonNullable<ReturnType<typeof getItemJoined>>): ItemDto =>
    toItemDto(joined, toLabelDtos(labelMap.get(joined.id) ?? []));
  const relationshipDtos: ItemRelationshipDto[] = [];
  for (const link of links) {
    const otherId = link.source_item_id === itemId ? link.target_item_id : link.source_item_id;
    const other = linkedRows.get(otherId);
    if (other === null || other === undefined) continue;
    relationshipDtos.push({
      id: link.id,
      name: relationshipNameFor(link, itemId),
      item: itemDto(other),
      createdAt: link.created_at,
    });
  }
  const duplicateOf = relationshipDtos.find((entry) => entry.name === "duplicate_of") ?? null;
  return {
    item: itemDto(row),
    parent: parentRow === null ? null : itemDto(parentRow),
    children: childRows.map(itemDto),
    related: relationshipDtos.filter((entry) => entry.name === "related"),
    predecessors: relationshipDtos.filter((entry) => entry.name === "predecessor"),
    successors: relationshipDtos.filter((entry) => entry.name === "successor"),
    duplicates: relationshipDtos.filter((entry) => entry.name === "duplicate"),
    duplicateOf,
    comments: listComments(db, itemId, { limit: DETAIL_COMMENT_LIMIT }).comments.map(toCommentDto),
    history: listHistory(db, itemId, { limit: DETAIL_HISTORY_LIMIT }).entries.map(toHistoryEntryDto),
  };
}
