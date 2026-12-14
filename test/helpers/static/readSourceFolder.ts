import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { WEB_SOURCE_DIR } from "./webSourceDir";

/** The concatenated text of every file directly inside `src/web/<folder>`. */
export function readSourceFolder(folder: string): string {
  const dir = join(WEB_SOURCE_DIR, folder);
  return readdirSync(dir)
    .sort()
    .map((file) => readFileSync(join(dir, file), "utf8"))
    .join("\n");
}
