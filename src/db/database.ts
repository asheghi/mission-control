import { Database } from "bun:sqlite";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { InternalError } from "../domain/errors";
import { migrate } from "./migrate";
import { migrations } from "./schema";

const DATABASE_FILE_NAME = "workboard.sqlite";
const BUSY_TIMEOUT_MS = 5000;
// Opening the same data directory from several processes at once is normal for
// this CLI (a PM plus its workers), so a transient open failure is retried.
const OPEN_ATTEMPTS = 3;
const OPEN_RETRY_MS = 25;
// The data directory can also be a source checkout (dev:board). Only ignore
// Workboard's own runtime paths at its root, never the whole directory.
const DATA_GITIGNORE = [
  "# Workboard runtime data",
  "/workboard.sqlite",
  "/workboard.sqlite-wal",
  "/workboard.sqlite-shm",
  "/workboard.sqlite-journal",
  "/workboard.pid",
  "/workboard.restore.lock",
  "/workboard.storage.json",
  "/workboard.storage.json.tmp-*",
  "/blobs/",
  "",
].join("\n");

function ensureDataGitignore(dataDir: string): void {
  try {
    // Exclusive creation preserves even an empty file or a symlink, and avoids
    // a check-then-write race with another initializer or a user's editor.
    writeFileSync(join(dataDir, ".gitignore"), DATA_GITIGNORE, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return;
    throw new InternalError(`Failed to create data directory .gitignore at ${dataDir}.`, { cause: error });
  }
}

export function databaseFilePath(dataDir: string): string {
  return join(dataDir, DATABASE_FILE_NAME);
}

export function openDatabase(dataDir: string): Database {
  try {
    mkdirSync(dataDir, { recursive: true });
  } catch (error) {
    throw new InternalError(`Failed to create data directory ${dataDir}.`, { cause: error });
  }

  ensureDataGitignore(dataDir);

  const path = databaseFilePath(dataDir);
  // Several CLI processes can open the same data directory at once (a PM and
  // its workers all comment and update). Opening is then a small race for the
  // WAL sidecar files, which used to surface as a one-off "unable to open
  // database file" that a plain retry cleared. Retry it once here instead of
  // making every caller do it.
  let lastError: unknown;
  for (let attempt = 1; attempt <= OPEN_ATTEMPTS; attempt += 1) {
    let db: Database | null = null;
    try {
      db = new Database(path);
      applyConnectionPragmas(db, path);
      return db;
    } catch (error) {
      lastError = error;
      if (db) {
        try {
          db.close();
        } catch {
          // Already closed by the failed pragma pass.
        }
      }
      if (attempt === OPEN_ATTEMPTS || !isTransientOpenFailure(error)) break;
      Bun.sleepSync(OPEN_RETRY_MS * attempt);
    }
  }
  if (lastError instanceof InternalError) throw lastError;
  throw new InternalError(`Failed to open the workboard database at ${path}.`, { cause: lastError });
}

/**
 * Run `fn` inside an immediate write transaction. `BEGIN IMMEDIATE` takes the
 * write lock up front, so a second process waits on busy_timeout instead of
 * hitting SQLITE_BUSY_SNAPSHOT when a deferred transaction tries to upgrade a
 * read snapshot to a write one.
 */
export function writeTransaction<T>(db: Database, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // The transaction may already be gone; the original error is what matters.
    }
    throw error;
  }
}

function isTransientOpenFailure(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /unable to open database file|database is locked|SQLITE_BUSY|SQLITE_CANTOPEN/i.test(message);
}

export function initializeDatabase(dataDir: string): Database {
  const db = openDatabase(dataDir);
  try {
    migrate(db, migrations);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

function applyConnectionPragmas(db: Database, path: string): void {
	try {
		db.exec("PRAGMA foreign_keys = ON");
		// busy_timeout first: it is what makes every later statement (and the
		// WAL switch in particular, which needs a write lock) wait instead of
		// failing at once when another process is writing.
		db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
		// Switching the journal mode takes a write lock for its duration, so
		// only do it when the database is not already in WAL. A second process
		// opening the same data directory used to race this on every start and
		// surface as "unable to open database file".
		const current = db.query("PRAGMA journal_mode").get() as { journal_mode: string } | null;
		if (path !== ":memory:" && current?.journal_mode !== "wal") {
			db.exec("PRAGMA journal_mode = WAL");
		}

    const foreignKeys = db.query("PRAGMA foreign_keys").get() as { foreign_keys: number } | null;
    const busyTimeout = db.query("PRAGMA busy_timeout").get() as { timeout: number } | null;
    const journalMode = db.query("PRAGMA journal_mode").get() as { journal_mode: string } | null;

    if (foreignKeys?.foreign_keys !== 1) {
      throw new InternalError("The foreign_keys pragma could not be enabled.");
    }
    if (busyTimeout?.timeout !== BUSY_TIMEOUT_MS) {
      throw new InternalError("The busy_timeout pragma could not be set.");
    }
    if (journalMode === null) {
      throw new InternalError("The journal_mode pragma could not be read.");
    }
    // In-memory databases always report "memory"; file-backed ones must be WAL.
    if (path !== ":memory:" && journalMode.journal_mode !== "wal") {
      throw new InternalError("The journal_mode pragma could not be set to WAL.");
    }
	} catch (error) {
		db.close();
		if (error instanceof InternalError) throw error;
		throw new InternalError(`Failed to configure the workboard database connection at ${path}.`, {
			cause: error,
		});
	}
}
