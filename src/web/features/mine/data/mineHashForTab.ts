import type { MineTab } from "../types";

export function mineHashForTab(tab: MineTab): string {
  return tab === "open" ? "#/mine" : `#/mine?status=${tab}`;
}
