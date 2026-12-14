import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { InternalError } from "../../domain/errors/InternalError";
import { ensureDataGitignore } from "./ensureDataGitignore";
import { databaseFilePath } from "./databaseFilePath";
import { OPEN_ATTEMPTS } from "./OPEN_ATTEMPTS";
import { applyConnectionPragmas } from "./applyConnectionPragmas";
import { isTransientOpenFailure } from "./isTransientOpenFailure";
import { OPEN_RETRY_MS } from "./OPEN_RETRY_MS";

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
