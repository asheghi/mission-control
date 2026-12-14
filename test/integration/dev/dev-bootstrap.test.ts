// Smoke test for `bun run dev:board`'s bootstrap: it spawns the real CLI
// (init, participant, token create) through the dev scripts' ENTRY path, so a
// broken path or a changed CLI contract fails here instead of on a developer's
// first run.
import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bootstrapBoard } from "../../../scripts/dev-common/bootstrapBoard";
import { runCli } from "../../helpers/cli/runCli";

describe("dev board bootstrap", () => {
  test("initializes a fresh board, is idempotent, and mints a token each run", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "workboard-dev-bootstrap-"));
    try {
      const options = { dataDir, participant: "dev", host: "127.0.0.1", port: 8765, route: "#/backlog", seed: false };
      const first = await bootstrapBoard(options);
      const second = await bootstrapBoard(options);

      expect(existsSync(join(dataDir, "workboard.sqlite"))).toBe(true);
      expect(first).toStartWith("wb_");
      expect(second).toStartWith("wb_");
      expect(second).not.toBe(first);

      const roster = await runCli(["--data", dataDir, "--json", "participant"]);
      expect(roster.code, roster.stderr).toBe(0);
      const names = (JSON.parse(roster.stdout) as Array<{ name: string }>).map((entry) => entry.name);
      expect(names.filter((name) => name === "dev")).toHaveLength(1);
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  }, 30_000);
});
