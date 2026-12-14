import { initializeDatabase } from "../db/database/initializeDatabase";
import type { Database } from "bun:sqlite";
import type { CommandContext } from "../cli";

export function openInitializedDb(ctx: CommandContext): Database {
  // initializeDatabase is idempotent: it applies pending migrations, which is
  // required because commands may run before an explicit `workboard init`.
  return initializeDatabase(ctx.dataDir);
}
