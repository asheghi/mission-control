import type { Database } from "bun:sqlite";
import { InternalError } from "../../domain/errors/InternalError";
import { BUSY_TIMEOUT_MS } from "./BUSY_TIMEOUT_MS";

export function applyConnectionPragmas(db: Database, path: string): void {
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
