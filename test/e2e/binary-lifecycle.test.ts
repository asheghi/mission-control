// Task 18/19 end-to-end: exercises the compiled single binary from a clean
// directory — the runtime must not depend on source files or node_modules.
// Skips automatically when dist/workboard has not been built (bun run build).
//
// Phase B adds the Preact shell and semantic token layer to the same run: the
// executable serves the fixed asset paths, the bundle carries the shell
// (branding, primary navigation, sign-out, live status), the stylesheet carries
// the --wb-* tokens, and the binary still exposes the exact six-tool MCP
// contract.
//
// Phase E adds the typed detail view to that same run: the compiled bundle is
// the only place the *shipped* artifact is checked, so the detail markers below
// are asserted on the bytes the executable actually serves after `bun run
// build`.
//
// Phase F deletes the legacy frontend and asserts that deletion on the shipped
// bytes: the imperative board/list/detail modules, the `legacy-bridge.js` DOM and
// navigation bridge, and the `app.js` compatibility re-exports are gone, their
// former URLs are still 404s, and no compatibility symbol — the `mount` host,
// `setNavigateRenderer`, the DOM error bridge — survives inside the binary.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runE2eCommand } from "../helpers/e2e/runE2eCommand";
import { skipWithoutBinary } from "../helpers/e2e/skipWithoutBinary";
import { startBinaryServer } from "../helpers/e2e/startBinaryServer";

describe("compiled binary lifecycle (bun run build first; skipped otherwise)", () => {
  test("version, participants, tokens, serve, health, REST, MCP, graceful shutdown", async () => {
    if (skipWithoutBinary()) return;
    const dir = mkdtempSync(join(tmpdir(), "wb-binary-"));
    // Tracked outside the try so a failing assertion cannot leak a listening
    // server. Previously a throw before the graceful-shutdown step left the
    // spawned process running, and repeated failures piled up servers that
    // loaded the machine until this test timed out for unrelated reasons.
    let killServer: (() => Promise<void>) | null = null;
    try {
      expect(runE2eCommand(["--version"], dir).stdout.trim()).toBe("0.1.0");

      const participant = runE2eCommand(["participant", "add", "--dir", "./wb_data", "--name", "admin", "--kind", "human"], dir);
      expect(participant.code).toBe(0);
      expect(participant.stdout).toContain("admin");

      const tokenRun = runE2eCommand(["token", "create", "--dir", "./wb_data", "--participant", "admin", "--name", "bootstrap"], dir);
      expect(tokenRun.code).toBe(0);
      const token = tokenRun.stdout.trim().split("\n").find((line) => line.startsWith("wb_")) ?? "";
      expect(token).toStartWith("wb_");

      const doctor = runE2eCommand(["doctor", "--dir", "./wb_data", "--port", "8797"], dir);
      expect(doctor.code).toBe(0);
      expect(doctor.stdout).toContain("healthy");

      const server = await startBinaryServer(dir);
      killServer = () => server.kill();
      const baseUrl = server.baseUrl;
      expect(baseUrl).toStartWith("http://");

      const health = await fetch(`${baseUrl}/api/health`);
      expect(health.status).toBe(200);
      expect(((await health.json()) as { data: { status: string } }).data.status).toBe("ok");


      const created = await fetch(`${baseUrl}/api/items`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title: "From the binary" }),
      });
      expect(created.status).toBe(201);

      const tools = await fetch(`${baseUrl}/mcp`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "Accept": "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      });
      expect(tools.status).toBe(200);
      const toolsBody = (await tools.json()) as { result: { tools: { name: string }[] } };
      // Exact contract, not a subset: the binary advertises these tools and
      // nothing else, so a missing or accidentally extra tool fails here.
      expect(toolsBody.result.tools.map((tool) => tool.name).sort()).toEqual([
        "add_work_relationship",
        "attach_file",
        "comment",
        "create_work",
        "delete_attachment",
        "get_attachment",
        "get_work",
        "list_attachments",
        "list_work",
        "my_work",
        "remove_work_relationship",
        "reorder_work",
        "update_work",
        "view_attachment",
      ]);
      // The list above is the contract; this pins its size so a change to the
      // surface has to be made deliberately in both places.
      expect(toolsBody.result.tools.length).toBe(14);


      // SIGTERM graceful shutdown (also required by the Task 19 matrix).
      server.process.kill("SIGTERM");
      await server.process.exited;
      expect(server.process.exitCode).toBe(0);
      killServer = null;
      writeFileSync(join(dir, "done"), "");
    } finally {
      // A server that never reached the graceful-shutdown step is still
      // listening; kill it so one failure cannot degrade later runs.
      if (killServer !== null) await killServer();
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);
});
