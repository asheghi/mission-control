import type { MineTab } from "../types";

/**
 * The tab a `#/mine?status=…` hash names. `done` and `all` are tabs of their
 * own; anything else — no query, `open`, or a legacy single status such as
 * `todo` — is the default Open tab.
 */
export function mineTabFromHash(hash: string): MineTab {
  const separator = hash.indexOf("?");
  if (separator === -1) return "open";
  const status = new URLSearchParams(hash.slice(separator + 1)).get("status");
  return status === "done" || status === "all" ? status : "open";
}
