import { join } from "node:path";

const repoRoot = join(import.meta.dir, "..", "..", "..");
// WORKBOARD_E2E_BINARY overrides the binary (a path, or "source" to force
// src/entry.ts): dist/ may hold a deployed binary that must not be rebuilt.
const override = process.env["WORKBOARD_E2E_BINARY"];

/** Where the e2e suites look for the repo, the compiled binary, and the source entrypoint. */
export const e2ePaths = {
  repoRoot,
  binary: override === "source"
    ? join(repoRoot, ".tmp", "no-binary")
    : override ?? join(repoRoot, "dist", "workboard"),
  entry: join(repoRoot, "src", "entry.ts"),
} as const;
