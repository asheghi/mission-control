import type { WorkStatus } from "../../../../domain/types";
import type { MineGroup, MineRow, MineTab } from "../types";
import { compareMineRows } from "./compareMineRows";

const GROUP_ORDER: Readonly<Record<MineTab, readonly WorkStatus[]>> = {
  open: ["doing", "blocked", "todo"],
  done: ["done"],
  all: ["doing", "blocked", "todo", "done"],
};

/** Rows of one tab, grouped by status in inbox order; empty groups are dropped. */
export function groupMineRows(rows: readonly MineRow[], tab: MineTab, today: string): MineGroup[] {
  return GROUP_ORDER[tab]
    .map((status) => ({
      status,
      rows: rows.filter((row) => row.item.status === status).sort((a, b) => compareMineRows(a, b, today)),
    }))
    .filter((group) => group.rows.length > 0);
}
