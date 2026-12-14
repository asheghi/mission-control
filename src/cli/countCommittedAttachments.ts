import type { Database } from "bun:sqlite";

/** How many attachments currently depend on the configured storage. */
export function countCommittedAttachments(db: Database): number {
  const row = db.query("SELECT COUNT(*) AS n FROM attachments WHERE state = 'committed'").get() as { n: number } | null;
  return row?.n ?? 0;
}
