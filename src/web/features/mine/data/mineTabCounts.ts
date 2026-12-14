import type { MineRow, MineTab } from "../types";

export function mineTabCounts(rows: readonly MineRow[]): Readonly<Record<MineTab, number>> {
  const done = rows.filter((row) => row.item.status === "done").length;
  return { open: rows.length - done, done, all: rows.length };
}
