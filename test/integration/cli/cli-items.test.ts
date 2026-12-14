// Task 11 black-box tests: work-item commands run as real subprocesses
// (bun run src/entry.ts …) in --json and human modes.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCliInDir } from "../../helpers/cli/runCliInDir";
import { parseWorkPayload } from "../../helpers/parseWorkPayload";

describe("CLI work items", () => {
  test("add/list/view/update/comment round-trip in --json and human modes", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);

      const added = await runCliInDir(dataDir, ["--json", "add", "Write docs", "--priority", "1", "--body", "see @local"]);
      expect(added.code).toBe(0);
      const addedJson = parseWorkPayload(added.stdout);
      const itemId = addedJson.item.id;
      expect(addedJson.item.title).toBe("Write docs");

      const list = await runCliInDir(dataDir, ["--json", "list"]);
      expect(list.code).toBe(0);
      const listJson = parseWorkPayload(list.stdout);
      expect(listJson.items.map((entry) => entry.id)).toContain(itemId);
      expect(listJson.nextCursor).toBeNull();

      const humanList = await runCliInDir(dataDir, ["list"]);
      expect(humanList.stdout).toContain(`#${itemId} [user_story] [todo] (P1) Write docs`);
      expect(humanList.stdout).toContain("(1 item(s))");

      const updated = await runCliInDir(dataDir, ["--json", "update", String(itemId), "--status", "doing", "--labels", "docs"]);
      expect(updated.code).toBe(0);
      const updatedJson = parseWorkPayload(updated.stdout);
      expect(updatedJson.changedFields).toEqual(["status", "labels"]);

      const commented = await runCliInDir(dataDir, ["--json", "comment", String(itemId), "making progress"]);
      expect(commented.code).toBe(0);
      expect(parseWorkPayload(commented.stdout).comment.body).toBe("making progress");

      const viewed = await runCliInDir(dataDir, ["--json", "view", String(itemId)]);
      expect(viewed.code).toBe(0);
      const viewJson = parseWorkPayload(viewed.stdout);
      expect(viewJson.item.status).toBe("doing");
      expect(viewJson.item.labels.map((label) => label.name)).toEqual(["docs"]);
      expect(viewJson.comments).toHaveLength(1);
      expect(viewJson.history.length).toBeGreaterThanOrEqual(2);

      const humanView = await runCliInDir(dataDir, ["view", String(itemId)]);
      expect(humanView.stdout).toContain(`#${itemId} [user_story] [doing] (P1) Write docs`);
      expect(humanView.stdout).toContain("@local: making progress");
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test("unknown assignee by name fails with a clear error", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      const result = await runCliInDir(dataDir, ["add", "Test", "--assignee", "nobody"]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("no participant named 'nobody'");
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test("invalid status is rejected with exit code 1", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      const added = parseWorkPayload((await runCliInDir(dataDir, ["--json", "add", "X"])).stdout);
      const result = await runCliInDir(dataDir, ["update", String(added.item.id), "--status", "archived"]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("workboard:");
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test("viewing a missing item exits nonzero", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      const result = await runCliInDir(dataDir, ["view", "999"]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("not found");
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

});
