import type { WorkStatus } from "../../../domain/types";
import type { ListItem, TableItem } from "../list/types";

export interface MineItem {
  readonly item: ListItem;
  readonly assigned: boolean;
  readonly mentioned: boolean;
}

export interface MinePage {
  readonly items: readonly MineItem[];
  readonly nextCursor: string | null;
}

export type MineTab = "open" | "done" | "all";

export interface MineRow {
  readonly item: TableItem;
  readonly assigned: boolean;
  readonly mentioned: boolean;
}

export interface MineRowsPage {
  readonly rows: readonly MineRow[];
  readonly nextCursor: string | null;
}

export interface MineGroup {
  readonly status: WorkStatus;
  readonly rows: readonly MineRow[];
}
