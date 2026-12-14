import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Database } from "bun:sqlite";

export function backupDatabase(db: Database, outputPath: string): string {
  if (existsSync(outputPath)) {
    throw new Error(`backup target already exists: ${outputPath}`);
  }
  mkdirSync(join(outputPath, ".."), { recursive: true });
  // VACUUM INTO writes a fully consistent snapshot; it fails if the target
  // exists, which we have already checked.
  db.run("VACUUM INTO ?", [outputPath]);
  return outputPath;
}
