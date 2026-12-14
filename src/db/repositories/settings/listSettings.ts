import type { Database } from "bun:sqlite";
import type { SettingRow } from "./types";

/** The stored rows among `keys`; a key without a row uses its default. */
export function listSettings(db: Database, keys: readonly string[]): SettingRow[] {
  if (keys.length === 0) return [];
  const placeholders = keys.map(() => "?").join(", ");
  return db
    .query(`SELECT key, value, updated_at, updated_by FROM board_settings WHERE key IN (${placeholders})`)
    .all(...keys) as SettingRow[];
}
