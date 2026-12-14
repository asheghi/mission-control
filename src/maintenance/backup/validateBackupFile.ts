import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import { Database as SqliteDatabase } from "bun:sqlite";
import { currentSchemaVersion } from "../../db/migrate/currentSchemaVersion";
import { migrations } from "../../db/schema";
import type { BackupValidation } from "../backup";
import { SQLITE_HEADER } from "./SQLITE_HEADER";
import { REQUIRED_TABLES } from "./REQUIRED_TABLES";

export function validateBackupFile(path: string): BackupValidation {
  if (!existsSync(path)) return { ok: false, reason: `no such file: ${path}` };
  const size = statSync(path).size;
  if (size < 100) return { ok: false, reason: "file is too small to be a SQLite database" };

  const header = Buffer.alloc(SQLITE_HEADER.length);
  const fd = openSync(path, "r");
  try {
    const bytesRead = readSync(fd, header, 0, header.length, 0);
    if (bytesRead !== header.length || header.toString("latin1") !== SQLITE_HEADER) {
      return { ok: false, reason: "not a SQLite database (bad header)" };
    }
  } finally {
    closeSync(fd);
  }

  let probe: SqliteDatabase;
  try {
    probe = new SqliteDatabase(path, { readonly: true });
  } catch (error) {
    return { ok: false, reason: `cannot open as SQLite: ${error instanceof Error ? error.message : String(error)}` };
  }
  try {
    const integrity = probe.query("PRAGMA integrity_check").get() as { integrity_check: string } | null;
    if (integrity?.integrity_check !== "ok") {
      return { ok: false, reason: `integrity check failed: ${integrity?.integrity_check ?? "unknown"}` };
    }
    for (const table of REQUIRED_TABLES) {
      const row = probe.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table);
      if (row === null) return { ok: false, reason: `missing required table: ${table}` };
    }
    const version = currentSchemaVersion(probe);
    if (version < 1 || version > migrations.length) {
      return { ok: false, reason: `unsupported schema version ${version}` };
    }
    return { ok: true, schemaVersion: version };
  } finally {
    probe.close();
  }
}
