import { describe, expect, test } from "bun:test";
import { parseCodexModels } from "../../../src/compose/discovery/parseCodexModels";
import { parseOpencodeModels } from "../../../src/compose/discovery/parseOpencodeModels";
import { extractAgentAnswer } from "../../../src/compose/run/extractAgentAnswer";
import { parseJsonFromText } from "../../../src/compose/run/parseJsonFromText";
import { AgentFailedError } from "../../../src/domain/errors/AgentFailedError";

describe("agent model discovery parsers", () => {
  test("codex: only listed models, with their reasoning levels and default", () => {
    const catalog = JSON.stringify({
      models: [
        { slug: "gpt-hidden", visibility: "hide", supported_reasoning_levels: [{ effort: "low" }] },
        { slug: "gpt-a", display_name: "GPT A", visibility: "list", default_reasoning_level: "medium",
          supported_reasoning_levels: [{ effort: "low" }, { effort: "medium" }, "high"] },
        { slug: "gpt-b", visibility: "list", default_reasoning_level: "ultra", supported_reasoning_levels: [] },
      ],
    });
    expect(parseCodexModels(catalog)).toEqual([
      { id: "gpt-a", label: "GPT A", efforts: ["low", "medium", "high"], defaultEffort: "medium" },
      { id: "gpt-b", label: "gpt-b", efforts: [], defaultEffort: null },
    ]);
    expect(parseCodexModels("not json")).toEqual([]);
  });

  test("opencode: verbose output yields ids and variants; plain output yields ids", () => {
    const verbose = [
      "opencode/free-one",
      JSON.stringify({ id: "free-one", variants: {} }, null, 2),
      "go/smart",
      JSON.stringify({ id: "smart", variants: { low: {}, high: { reasoningEffort: "high" } } }, null, 2),
    ].join("\n");
    expect(parseOpencodeModels(verbose)).toEqual([
      { id: "opencode/free-one", label: "opencode/free-one", efforts: [], defaultEffort: null },
      { id: "go/smart", label: "go/smart", efforts: ["low", "high"], defaultEffort: null },
    ]);
    expect(parseOpencodeModels("a/b\nc/d\n").map((model) => model.id)).toEqual(["a/b", "c/d"]);
  });
});

describe("agent answer extraction", () => {
  test("finds JSON in fences and surrounding prose", () => {
    expect(parseJsonFromText("```json\n{\"items\": []}\n```")).toEqual({ items: [] });
    expect(parseJsonFromText("Here you go: {\"a\": 1} — enjoy")).toEqual({ a: 1 });
    expect(parseJsonFromText("no json here")).toBeUndefined();
  });

  test("claude: prefers structured output, falls back to result text, surfaces errors", () => {
    const structured = JSON.stringify({ is_error: false, result: "", structured_output: { items: [{ title: "A" }] } });
    expect(extractAgentAnswer("claude", structured, null)).toEqual({ items: [{ title: "A" }] });
    const text = JSON.stringify({ is_error: false, result: "```json\n{\"items\":[]}\n```" });
    expect(extractAgentAnswer("claude", text, null)).toEqual({ items: [] });
    const failed = JSON.stringify({ is_error: true, result: "Not logged in" });
    expect(() => extractAgentAnswer("claude", failed, null)).toThrow("Not logged in");
  });

  test("codex reads the output file; opencode takes the last text event", () => {
    expect(extractAgentAnswer("codex", "noise", "{\"items\":[1]}")).toEqual({ items: [1] });
    const events = [
      JSON.stringify({ type: "step_start", part: {} }),
      JSON.stringify({ type: "text", part: { type: "text", text: "draft" } }),
      JSON.stringify({ type: "text", part: { type: "text", text: "{\"items\":[2]}" } }),
    ].join("\n");
    expect(extractAgentAnswer("opencode", events, null)).toEqual({ items: [2] });
    const error = JSON.stringify({ type: "error", error: { data: { message: "model not found" } } });
    expect(() => extractAgentAnswer("opencode", error, null)).toThrow("model not found");
    expect(() => extractAgentAnswer("codex", "", null)).toThrow(AgentFailedError);
  });
});
