import type { Database } from "bun:sqlite";
import { migrate } from "../migrate/migrate";
import { migrations } from "../schema";
import { openDatabase } from "./openDatabase";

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
