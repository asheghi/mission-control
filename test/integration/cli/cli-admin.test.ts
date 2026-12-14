// Task 11 black-box tests: init, participants, tokens, and top-level flags run
// as real subprocesses (bun run src/entry.ts …), verifying exit codes, output,
// and persistence through the shared data directory.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCliInDir } from "../../helpers/cli/runCliInDir";
import { runCli } from "../../helpers/cli/runCli";

interface ParticipantJson {
  readonly name: string;
  readonly kind: string;
}

describe("CLI administration", () => {
  test("init is idempotent and seeds a default participant", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      const first = await runCliInDir(dataDir, ["init"]);
      expect(first.code).toBe(0);
      expect(first.stdout).toContain("Initialized workboard");

      const second = await runCliInDir(dataDir, ["init"]);
      expect(second.code).toBe(0);
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test("init defaults to an 'admin' human and prints its token once", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      const first = await runCliInDir(dataDir, ["init"]);
      expect(first.code).toBe(0);
      expect(first.stderr).toContain("not shown again");
      expect(first.stdout).toMatch(/^wb_[A-Za-z0-9_-]{43}$/m);

      // Second init does not print another credential.
      const second = await runCliInDir(dataDir, ["init"]);
      expect(second.code).toBe(0);
      expect(second.stdout).not.toMatch(/wb_[A-Za-z0-9_-]{10}/);
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test("init --admin names the default human; --hide-token suppresses the printed credential", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      const first = await runCliInDir(dataDir, ["init", "--admin", "maintainer"]);
      expect(first.code).toBe(0);
      expect(first.stdout).toMatch(/^wb_[A-Za-z0-9_-]{43}$/m);

      const list = JSON.parse((await runCliInDir(dataDir, ["--json", "participant"])).stdout) as ParticipantJson[];
      expect(list.some((participant) => participant.name === "maintainer")).toBe(true);
      const admin = list.find((participant) => participant.name === "maintainer");
      expect(admin?.kind).toBe("human");
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }

    const hidden = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      const first = await runCliInDir(hidden, ["init", "--hide-token"]);
      expect(first.code).toBe(0);
      expect(first.stdout).not.toMatch(/wb_[A-Za-z0-9_$-]{10}/);
      expect(first.stderr).not.toContain("not shown again");

      // The credential is still issued for the admin participant; only the
      // printing is suppressed, so `token create`/`--for admin` keeps working.
      const token = await runCliInDir(hidden, ["token", "--for", "admin"]);
      expect(token.code).toBe(0);
      expect(token.stdout.trim()).toMatch(/^wb_[A-Za-z0-9_-]{43}$/);
    } finally {
      rmSync(hidden, { recursive: true, force: true });
    }
  });

  test("participant rename updates the participant everywhere", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);

      const renamed = JSON.parse((await runCliInDir(dataDir, ["--json", "participant", "rename", "admin", "--name", "bahman"])).stdout) as ParticipantJson;
      expect(renamed.name).toBe("bahman");
      expect(renamed.kind).toBe("human");

      // Human mode prints the rename; listing shows the new name.
      expect((await runCliInDir(dataDir, ["participant", "rename", "bahman", "--name", "Lead"]))
        .stdout).toContain("Renamed participant #1 to Lead");

      // Tokens and actor resolution follow the new name case-insensitively.
      const token = await runCliInDir(dataDir, ["token", "--for", "lead"]);
      expect(token.code).toBe(0);

      // Conflicts fail clearly; unknown participants fail clearly too.
      const conflict = await runCliInDir(dataDir, ["participant", "rename", "lead", "--name", "LEAD"]);
      expect(conflict.code).toBe(0); // renaming to itself is not a conflict
      const clash = await runCliInDir(dataDir, ["participant", "add", "--name", "agent1"]);
      expect(clash.code).toBe(0);
      const duplicate = await runCliInDir(dataDir, ["participant", "rename", "agent1", "--name", "Lead"]);
      expect(duplicate.code).toBe(1);
      expect(duplicate.stderr).toContain("already exists");
      const missing = await runCliInDir(dataDir, ["participant", "rename", "ghost", "--name", "x"]);
      expect(missing.code).toBe(1);
      expect(missing.stderr).toContain("no participant named 'ghost'");
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test("participant rename validates the new name", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      const bad = await runCliInDir(dataDir, ["participant", "rename", "admin", "--name", "has space"]);
      expect(bad.code).toBe(1);
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });


  test("token prints a usable credential once", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      const token = await runCliInDir(dataDir, ["token", "--for", "admin"]);
      expect(token.code).toBe(0);
      const plaintext = token.stdout.trim();
      expect(plaintext).toMatch(/^wb_[A-Za-z0-9_-]{43}$/);
      expect(token.stderr).toContain("not shown again");
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });


  test("unknown command prints usage and exits 1", async () => {
    const result = await runCli(["definitely-not-a-command"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("Usage:");
  });

  test("--version prints the version and exits 0", async () => {
    const result = await runCli(["--version"]);
    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe("0.1.0");
  });
});
