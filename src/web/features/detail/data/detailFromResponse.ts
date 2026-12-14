import { ITEM_RELATIONSHIP_NAMES } from "../../../../domain/types/ITEM_RELATIONSHIP_NAMES";
import type { ItemRelationshipName } from "../../../../domain/types";
import type { DetailComment, DetailHistoryEntry, DetailItem, DetailPayload, DetailRelationship } from "../types";
import { isRecord } from "./isRecord";
import { itemFromValue } from "./itemFromValue";
import { commentFromValue } from "./commentFromValue";
import { isId } from "./isId";
import { isTimestamp } from "./isTimestamp";

export function detailFromResponse(response: unknown): DetailPayload | null {
  if (!isRecord(response) || !isRecord(response.data) || !Array.isArray(response.data.comments)
    || !Array.isArray(response.data.history) || !Array.isArray(response.data.children)
    || !Array.isArray(response.data.related) || !Array.isArray(response.data.predecessors)
    || !Array.isArray(response.data.successors) || !Array.isArray(response.data.duplicates)) return null;
  const item = itemFromValue(response.data.item);
  const parentValue = response.data.parent ?? null;
  const parent = parentValue === null ? null : itemFromValue(parentValue);
  if (item === null || (parentValue !== null && parent === null)) return null;
  const children: DetailItem[] = [];
  for (const candidate of response.data.children) {
    const child = itemFromValue(candidate);
    if (child === null) return null;
    children.push(child);
  }
  const parseRelationships = (value: unknown[]): DetailRelationship[] | null => {
    const result: DetailRelationship[] = [];
    for (const candidate of value) {
      const relationship = relationshipFromValue(candidate);
      if (relationship === null) return null;
      result.push(relationship);
    }
    return result;
  };
  const related = parseRelationships(response.data.related);
  const predecessors = parseRelationships(response.data.predecessors);
  const successors = parseRelationships(response.data.successors);
  const duplicates = parseRelationships(response.data.duplicates);
  const duplicateOfValue = response.data.duplicateOf ?? null;
  const duplicateOf = duplicateOfValue === null ? null : relationshipFromValue(duplicateOfValue);
  if (related === null || predecessors === null || successors === null || duplicates === null
    || (duplicateOfValue !== null && duplicateOf === null)) return null;
  const comments: DetailComment[] = [];
  for (const candidate of response.data.comments) {
    const comment = commentFromValue(candidate);
    if (comment === null) return null;
    comments.push(comment);
  }
  const history: DetailHistoryEntry[] = [];
  for (const candidate of response.data.history) {
    const entry = historyFromValue(candidate);
    if (entry === null) return null;
    history.push(entry);
  }
  return { item, parent, children, related, predecessors, successors, duplicates, duplicateOf, comments, history };
}

function historyFromValue(value: unknown): DetailHistoryEntry | null {
  if (!isRecord(value) || !isId(value.id) || typeof value.actorName !== "string" || typeof value.field !== "string"
    || (value.oldValue !== null && typeof value.oldValue !== "string")
    || (value.newValue !== null && typeof value.newValue !== "string") || !isTimestamp(value.createdAt)) return null;
  return {
    id: value.id,
    actorName: value.actorName,
    field: value.field,
    oldValue: value.oldValue,
    newValue: value.newValue,
    createdAt: value.createdAt,
  };
}

function relationshipFromValue(value: unknown): DetailRelationship | null {
  if (!isRecord(value) || !isId(value.id) || typeof value.name !== "string"
    || !(ITEM_RELATIONSHIP_NAMES as readonly string[]).includes(value.name)
    || !isTimestamp(value.createdAt)) return null;
  const item = itemFromValue(value.item);
  return item === null ? null : {
    id: value.id,
    name: value.name as ItemRelationshipName,
    item,
    createdAt: value.createdAt,
  };
}
