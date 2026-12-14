import { join } from "node:path";

/** Absolute path of a `src/maintenance/serve-lock/<name>.ts` module, for child-process scripts. */
export function serveLockSource(name: string): string {
  return join(import.meta.dir, "../../../src/maintenance/serve-lock", `${name}.ts`);
}
