// /api/compose: agent discovery and drafting, with a fake process runner so no
// real agent CLI is started.
import { describe, expect, test } from "bun:test";
import { ComposeService } from "../../../src/compose/ComposeService";
import type { ProcessOptions, ProcessResult, ProcessRunner } from "../../../src/compose/types";
import { authHeader } from "../../helpers/api/authHeader";
import { probe } from "../../helpers/api/probe";
import { withApi } from "../../helpers/api/withApi";

interface Call { readonly argv: readonly string[]; readonly options: ProcessOptions }

const ok = (stdout: string): ProcessResult => ({ exitCode: 0, stdout, stderr: "", timedOut: false, aborted: false });

function fakeCompose(answer: (call: Call) => ProcessResult) {
  const calls: Call[] = [];
  const runner: ProcessRunner = (argv, options) => {
    calls.push({ argv, options });
    if (argv[1] === "models") return Promise.resolve(ok("go/model-a\n{\"variants\":{\"high\":{}}}\n"));
    return Promise.resolve(answer({ argv, options }));
  };
  const installed = new Set(["claude", "opencode"]);
  const compose = new ComposeService({ runner, resolveBinary: (name) => (installed.has(name) ? `/usr/bin/${name}` : null) });
  return { compose, calls };
}

const claudeAnswer = (payload: unknown): ProcessResult =>
  ok(JSON.stringify({ is_error: false, result: "", structured_output: payload }));

const postCompose = (url: string, token: string, body: unknown) =>
  probe(fetch(`${url}/api/compose`, {
    method: "POST",
    headers: { ...authHeader(token), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));

describe("compose routes", () => {
  test("lists installed agents with their models and reasoning levels", async () => {
    const { compose } = fakeCompose(() => ok(""));
    await withApi(async ({ url, aliceToken }) => {
      const listed = await probe(fetch(`${url}/api/compose/agents`, { headers: authHeader(aliceToken) }));
      expect(listed.status).toBe(200);
      const data = listed.body.data as unknown as { enabled: boolean; agents: { id: string; available: boolean; models: { id: string; label: string; efforts: string[]; defaultEffort: string | null }[] }[] };
      expect(data.enabled).toBe(true);
      expect(data.agents.map((agent) => [agent.id, agent.available])).toEqual([["claude", true], ["codex", false], ["opencode", true]]);
      expect(data.agents[2]?.models).toEqual([{ id: "go/model-a", label: "go/model-a", efforts: ["high"], defaultEffort: null }]);
    }, { compose });
  });

  test("drafts items with the chosen model and the board's context, writing nothing", async () => {
    const { compose, calls } = fakeCompose(() => claudeAnswer({
      notes: "Assumed CSV.",
      items: [{ title: "Export", type: "feature", priority: 1, estimate: null, labels: ["Backend", "nope"], body: "", children: [{ title: "Do it", type: "task" }] }],
    }));
    await withApi(async ({ url, aliceToken, service, alice }) => {
      service.createLabel(alice, { name: "backend", color: "#336699" });
      const parent = service.createItem(alice, { title: "Reporting", type: "feature" }).item.id;
      const before = service.listItems(alice).items.length;
      const drafted = await postCompose(url, aliceToken, { agent: "claude", model: "haiku", effort: "low", prompt: "Export the backlog", parentId: parent });
      expect(drafted.status).toBe(200);
      const draft = drafted.body.data as unknown as { notes: string; parentId: number; items: { title: string; labels: string[]; children: { type: string }[] }[] };
      expect(draft.notes).toBe("Assumed CSV.");
      expect(draft.parentId).toBe(parent);
      expect(draft.items[0]?.labels).toEqual(["backend"]);
      expect(draft.items[0]?.children[0]?.type).toBe("task");
      expect(service.listItems(alice).items.length).toBe(before);

      const run = calls.find((call) => call.argv.includes("-p"));
      for (const arg of ["/usr/bin/claude", "--model", "haiku", "--effort", "low"]) expect(run?.argv).toContain(arg);
      expect(run?.options.stdin).toContain("Export the backlog");
      expect(run?.options.stdin).toContain("#" + String(parent) + " \"Reporting\"");
    }, { compose });
  });

  test("rejects agents, models, and levels the server did not list", async () => {
    const { compose } = fakeCompose(() => claudeAnswer({ items: [] }));
    await withApi(async ({ url, aliceToken }) => {
      const base = { agent: "claude", model: "haiku", prompt: "x" };
      expect((await postCompose(url, aliceToken, { ...base, agent: "codex" })).status).toBe(400);
      expect((await postCompose(url, aliceToken, { ...base, model: "gpt-9" })).status).toBe(400);
      expect((await postCompose(url, aliceToken, { ...base, effort: "ludicrous" })).status).toBe(400);
      expect((await postCompose(url, aliceToken, { ...base, model: "--dangerous" })).status).toBe(400);
      expect((await postCompose(url, aliceToken, { ...base, prompt: "   " })).status).toBe(400);
    }, { compose });
  });

  test("an agent that fails or proposes nothing is a 502", async () => {
    let result = ok("");
    const { compose } = fakeCompose(() => result);
    await withApi(async ({ url, aliceToken }) => {
      const body = { agent: "claude", model: "haiku", prompt: "x" };
      result = { exitCode: 1, stdout: "", stderr: "boom", timedOut: false, aborted: false };
      const crashed = await postCompose(url, aliceToken, body);
      expect(crashed.status).toBe(502);
      expect((crashed.body as unknown as { error: { code: string } }).error.code).toBe("AGENT_FAILED");
      result = claudeAnswer({ items: [] });
      expect((await postCompose(url, aliceToken, body)).status).toBe(502);
      result = { exitCode: null, stdout: "", stderr: "", timedOut: true, aborted: false };
      expect((await postCompose(url, aliceToken, body)).status).toBe(502);
    }, { compose });
  });

  test("is for people only, and can be turned off", async () => {
    const { compose, calls } = fakeCompose(() => claudeAnswer({ items: [{ title: "A" }] }));
    await withApi(async ({ url, agentToken }) => {
      expect((await probe(fetch(`${url}/api/compose/agents`, { headers: authHeader(agentToken) }))).status).toBe(403);
      expect((await postCompose(url, agentToken, { agent: "claude", model: "haiku", prompt: "x" })).status).toBe(403);
      expect(calls).toHaveLength(0);
    }, { compose });
    await withApi(async ({ url, aliceToken }) => {
      const listed = await probe(fetch(`${url}/api/compose/agents`, { headers: authHeader(aliceToken) }));
      expect(listed.body.data as unknown).toEqual({ enabled: false, agents: [] });
      expect((await postCompose(url, aliceToken, { agent: "claude", model: "haiku", prompt: "x" })).status).toBe(403);
    });
  });
});
