import type { Database } from "bun:sqlite";

export function deleteSetting(db: Database, key: string): void {
  db.run("DELETE FROM board_settings WHERE key = ?", [key]);
}
