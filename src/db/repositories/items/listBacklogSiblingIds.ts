import type { Database } from "bun:sqlite";
import { listBacklogItems } from "./listBacklogItems";

/** Unfinished sibling ids of one parent scope in backlog order. */
export function listBacklogSiblingIds(db: Database, parentId: number | null): number[] {
  return listBacklogItems(db, { parentId }).map((row) => row.id);
}
