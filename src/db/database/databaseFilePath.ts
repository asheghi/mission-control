import { join } from "node:path";
import { DATABASE_FILE_NAME } from "./DATABASE_FILE_NAME";

export function databaseFilePath(dataDir: string): string {
  return join(dataDir, DATABASE_FILE_NAME);
}
