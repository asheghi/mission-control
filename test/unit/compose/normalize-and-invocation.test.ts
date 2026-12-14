import { describe, expect, test } from "bun:test";
import { buildAgentInvocation } from "../../../src/compose/run/buildAgentInvocation";
import { buildComposePrompt } from "../../../src/compose/run/buildComposePrompt";
import { normalizeDraftItems } from "../../../src/compose/run/normalizeDraftItems";
import { DEFAULT_COMPOSE_TEMPLATE } from "../../../src/domain/compose-template/DEFAULT_COMPOSE_TEMPLATE";

const labels = new Map([["frontend", "Frontend"]]);

describe("normalizeDraftItems", () => {
  test("coerces sloppy agent output into a valid tree", () => {
    const [root] = normalizeDraftItems([
      {
        title: `  ${"x".repeat(300)}  `,
        type: "User Story",
        priority: 7,
        estimate: 3.5,
        labels: ["FRONTEND", "unknown", "frontend"],
        children: [{ title: "Child", type: "bogus" }, { title: "   " }],
      },
    ], labels, false);
    expect(root?.title).toHaveLength(256);
    expect(root?.type).toBe("user_story");
    expect(root?.priority).toBe(2);
    expect(root?.estimate).toBeNull();
    expect(root?.labels).toEqual(["Frontend"]);
    expect(root?.children.map((child) => [child.title, child.type])).toEqual([["Child", "task"]]);
  });

  test("a root task becomes a story unless the tree goes under a parent", () => {
    expect(normalizeDraftItems([{ title: "T", type: "task" }], labels, false)[0]?.type).toBe("user_story");
    expect(normalizeDraftItems([{ title: "T", type: "task" }], labels, true)[0]?.type).toBe("task");
  });

  test("cuts at the depth and size limits", () => {
    const deep = [{ title: "1", children: [{ title: "2", children: [{ title: "3", children: [{ title: "4" }] }] }] }];
    const [one] = normalizeDraftItems(deep, labels, false);
    expect(one?.children[0]?.children[0]?.children).toEqual([]);
    const many = Array.from({ length: 80 }, (_, index) => ({ title: `Item ${String(index)}` }));
    expect(normalizeDraftItems(many, labels, false)).toHaveLength(50);
    expect(normalizeDraftItems("nope", labels, false)).toEqual([]);
  });
});

describe("buildAgentInvocation", () => {
  const base = { binary: "/bin/x", model: "m1", prompt: "PROMPT", workDir: "/tmp/w", schemaFile: "/tmp/w/schema.json", schemaJson: "{}" };

  test("claude runs headless without tools, MCP servers, or a saved session", () => {
    const run = buildAgentInvocation({ ...base, agent: "claude", effort: "high" });
    for (const arg of ["-p", "--model", "m1", "--effort", "high", "--tools", "", "--strict-mcp-config", "--no-session-persistence"]) expect(run.argv).toContain(arg);
    expect(run.stdin).toBe("PROMPT");
    expect(run.argv).not.toContain("PROMPT");
  });

  test("codex runs read-only and writes its answer to a file", () => {
    const run = buildAgentInvocation({ ...base, agent: "codex", effort: "low" });
    for (const arg of ["exec", "--sandbox", "read-only", "-c", "model_reasoning_effort=\"low\"", "--output-schema", "/tmp/w/schema.json"]) expect(run.argv).toContain(arg);
    expect(run.outputFile).toBe("/tmp/w/answer.json");
    expect(run.argv.at(-1)).toBe("-");
  });

  test("opencode passes the prompt after -- and omits the variant when unset", () => {
    const run = buildAgentInvocation({ ...base, agent: "opencode", effort: null });
    expect(run.argv.slice(-2)).toEqual(["--", "PROMPT"]);
    expect(run.argv).not.toContain("--variant");
    expect(run.argv).toContain("workboard-compose");
    const config = JSON.parse(run.env?.OPENCODE_CONFIG_CONTENT ?? "{}") as { agent: Record<string, { permission: Record<string, string> }> };
    expect(config.agent["workboard-compose"]?.permission).toMatchObject({ bash: "deny", edit: "deny", webfetch: "deny" });
  });

  test("the prompt fences the request and names the board's labels and parent", () => {
    const prompt = buildComposePrompt("Add CSV export", { labels: ["Frontend"], parent: { id: 7, title: "Reporting", type: "feature" }, template: DEFAULT_COMPOSE_TEMPLATE });
    expect(prompt).toContain("<<<\nAdd CSV export\n>>>");
    expect(prompt).toContain("Frontend");
    expect(prompt).toContain("#7 \"Reporting\"");
    expect(prompt).toContain("**Acceptance criteria**");
  });

  test("a custom template replaces the guidance but never the JSON contract", () => {
    const prompt = buildComposePrompt("x", { labels: [], parent: null, template: { instructions: "Plan like a pirate.", bodyFormat: "" } });
    expect(prompt.startsWith("Plan like a pirate.")).toBe(true);
    expect(prompt).not.toContain("<<<FORMAT");
    expect(prompt).toContain("Answer with a single JSON object");
    expect(prompt).toContain("Do not use any tools");
  });
});
