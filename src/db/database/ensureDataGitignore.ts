import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { InternalError } from "../../domain/errors/InternalError";
import { DATA_GITIGNORE } from "./DATA_GITIGNORE";

export function ensureDataGitignore(dataDir: string): void {
  try {
    // Exclusive creation preserves even an empty file or a symlink, and avoids
    // a check-then-write race with another initializer or a user's editor.
    writeFileSync(join(dataDir, ".gitignore"), DATA_GITIGNORE, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return;
    throw new InternalError(`Failed to create data directory .gitignore at ${dataDir}.`, { cause: error });
  }
}
