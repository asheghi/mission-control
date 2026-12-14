import { ITEM_RELATIONSHIP_LABELS } from "../../../../domain/types/ITEM_RELATIONSHIP_LABELS";

export function relationshipVerb(added: boolean, name: string, itemId: number): string {
  const target = `#${itemId}`;
  if (name === "duplicate_of") return added ? `marked this a duplicate of ${target}` : `unmarked this as a duplicate of ${target}`;
  if (name === "duplicate") return added ? `marked ${target} as a duplicate` : `unmarked ${target} as a duplicate`;
  if (name === "related") return added ? `linked related item ${target}` : `unlinked related item ${target}`;
  const label = ((ITEM_RELATIONSHIP_LABELS as Readonly<Record<string, string>>)[name] ?? name).toLowerCase();
  return added ? `added ${label} ${target}` : `removed ${label} ${target}`;
}
