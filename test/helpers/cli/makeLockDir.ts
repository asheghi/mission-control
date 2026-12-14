import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function makeLockDir(): string {
  return mkdtempSync(join(tmpdir(), "wb-native-lock-"));
}
