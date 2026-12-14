import type { BoardItem, BoardItemPatch } from "../types";

export type UpdateItem = (item: BoardItem, patch: BoardItemPatch, wire: Record<string, unknown>) => void;
