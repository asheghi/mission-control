import { mkdirSync, accessSync, constants } from "node:fs";
import type { Database as SqliteDatabase } from "bun:sqlite";
import { initializeDatabase } from "../../db/database/initializeDatabase";
import { currentSchemaVersion } from "../../db/migrate/currentSchemaVersion";
import { migrations } from "../../db/schema";
import type { DoctorOptions, CheckResult } from "../backup";

export function runDoctor(dataDir: string, options: DoctorOptions = {}): { healthy: boolean; checks: CheckResult[] } {
  const checks: CheckResult[] = [];
  const record = (name: string, ok: boolean, detail: string): void => {
    checks.push({ name, ok, detail });
  };

  // 1. Data directory exists and is writable.
  let db: SqliteDatabase | null = null;
  try {
    mkdirSync(dataDir, { recursive: true });
    accessSync(dataDir, constants.W_OK);
    record("data directory", true, `${dataDir} is writable`);
  } catch (error) {
    record("data directory", false, `${dataDir}: ${error instanceof Error ? error.message : String(error)}`);
    return { healthy: false, checks };
  }

  // 2. Database opens and passes integrity_check.
  try {
    db = initializeDatabase(dataDir);
    const integrity = db.query("PRAGMA integrity_check").get() as { integrity_check: string } | null;
    record("database integrity", integrity?.integrity_check === "ok", `integrity_check: ${integrity?.integrity_check ?? "unknown"}`);
  } catch (error) {
    record("database integrity", false, `open failed: ${error instanceof Error ? error.message : String(error)}`);
    return { healthy: false, checks };
  }

  try {
    const asserted = db;

    // 3. Migration version matches this executable.
    const version = currentSchemaVersion(asserted);
    const versionOk = version === migrations.length;
    record(
      "schema version",
      versionOk,
      versionOk ? `v${version} (current)` : `database v${version}, executable supports v${migrations.length}`,
    );

    // 4. Foreign-key check reports no violations.
    const violations = asserted.query("PRAGMA foreign_key_check").all();
    record("foreign keys", violations.length === 0, `${violations.length} violation(s)`);

    // 5. Entity counts without leaking secrets.
    const participants = asserted.query("SELECT COUNT(*) AS n FROM participants").get() as { n: number };
    const tokens = asserted.query("SELECT COUNT(*) AS n FROM api_tokens").get() as { n: number };
    const items = asserted.query("SELECT COUNT(*) AS n FROM items").get() as { n: number };
    record(
      "content counts",
      true,
      `${items.n} item(s), ${participants.n} participant(s), ${tokens.n} token(s) (digests only, never plaintext)`,
    );
  } finally {
    db.close();
  }

  // 6. Host/port availability (informational: busy is expected while serve runs).
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 8765;
  let server: { stop(closeActive: boolean): void } | null = null;
  try {
    server = Bun.listen({ hostname: host, port, socket: {} });
    record("port availability", true, `${host}:${port} is available`);
  } catch {
    record("port availability", true, `${host}:${port} is in use (expected while serve is running)`);
  } finally {
    if (server) server.stop(true);
  }

  return { healthy: checks.every((check) => check.ok), checks };
}
