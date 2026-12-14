import type { Database } from "bun:sqlite";

export function putSetting(db: Database, input: { key: string; value: string; updatedAt: string; updatedBy: number }): void {
  db.run(
    "INSERT INTO board_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by",
    [input.key, input.value, input.updatedAt, input.updatedBy],
  );
}
