// Shared plumbing for the development board scripts (dev.ts, dev-link.ts).
//
// SECURITY — code here prints a live bearer token on purpose, for a throwaway
// local board only. See the security note at the top of scripts/dev.ts.

import { resolve } from "node:path";

export const ENTRY = resolve(import.meta.dir, "..", "..", "src", "entry.ts");
