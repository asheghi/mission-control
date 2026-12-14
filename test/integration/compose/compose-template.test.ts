// /api/compose/template: a board-wide, persistent prompt template.
import { describe, expect, test } from "bun:test";
import { ComposeService } from "../../../src/compose/ComposeService";
import type { ProcessOptions, ProcessResult } from "../../../src/compose/types";
import { DEFAULT_COMPOSE_TEMPLATE } from "../../../src/domain/compose-template/DEFAULT_COMPOSE_TEMPLATE";
import { authHeader } from "../../helpers/api/authHeader";
import { probe } from "../../helpers/api/probe";
import { withApi } from "../../helpers/api/withApi";

interface TemplateBody {
  instructions: string;
  bodyFormat: string;
  customized: { instructions: boolean; bodyFormat: boolean };
  updatedBy: { name: string } | null;
}

const request = (url: string, token: string, method: string, body?: unknown) =>
  probe(fetch(`${url}/api/compose/template`, {
    method,
    headers: { ...authHeader(token), "Content-Type": "application/json" },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  }));

const templateOf = (body: { data: unknown }) => body.data as TemplateBody;

describe("compose template", () => {
  test("starts at the default, saves per field, persists, and resets with null", async () => {
    await withApi(async ({ url, aliceToken, service, alice }) => {
      const initial = templateOf((await request(url, aliceToken, "GET")).body);
      expect(initial.instructions).toBe(DEFAULT_COMPOSE_TEMPLATE.instructions);
      expect(initial.customized).toEqual({ instructions: false, bodyFormat: false });
      expect(initial.updatedBy).toBeNull();

      const saved = await request(url, aliceToken, "PUT", { bodyFormat: "## Why\n## Done when" });
      expect(saved.status).toBe(200);
      expect(templateOf(saved.body).customized).toEqual({ instructions: false, bodyFormat: true });
      expect(templateOf(saved.body).updatedBy?.name).toBe("alice");

      // Stored in the database, so any later reader sees it.
      expect(service.getComposeTemplate(alice).bodyFormat).toBe("## Why\n## Done when");

      const reset = await request(url, aliceToken, "PUT", { bodyFormat: null });
      expect(templateOf(reset.body).bodyFormat).toBe(DEFAULT_COMPOSE_TEMPLATE.bodyFormat);
      expect(templateOf(reset.body).customized.bodyFormat).toBe(false);
    });
  });

  test("validates input and is for people only", async () => {
    await withApi(async ({ url, aliceToken, agentToken }) => {
      expect((await request(url, aliceToken, "PUT", { instructions: "   " })).status).toBe(400);
      expect((await request(url, aliceToken, "PUT", {})).status).toBe(400);
      expect((await request(url, aliceToken, "PUT", { systemPrompt: "x" })).status).toBe(400);
      expect((await request(url, aliceToken, "PUT", { bodyFormat: "x".repeat(4001) })).status).toBe(400);
      expect((await request(url, agentToken, "GET")).status).toBe(403);
      expect((await request(url, agentToken, "PUT", { instructions: "x" })).status).toBe(403);
    });
  });

  test("drafts use the saved template, and the JSON contract is still appended", async () => {
    const prompts: string[] = [];
    const runner = (argv: readonly string[], options: ProcessOptions): Promise<ProcessResult> => {
      if (options.stdin !== undefined) prompts.push(options.stdin);
      const stdout = argv.includes("-p") ? JSON.stringify({ is_error: false, result: "", structured_output: { items: [{ title: "A", type: "bug" }] } }) : "";
      return Promise.resolve({ exitCode: 0, stdout, stderr: "", timedOut: false, aborted: false });
    };
    const compose = new ComposeService({ runner, resolveBinary: (name) => (name === "claude" ? "/usr/bin/claude" : null) });
    await withApi(async ({ url, aliceToken }) => {
      await request(url, aliceToken, "PUT", { instructions: "Plan in tiny steps.", bodyFormat: "WHY / DONE-WHEN" });
      const drafted = await probe(fetch(`${url}/api/compose`, {
        method: "POST",
        headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
        body: JSON.stringify({ agent: "claude", model: "haiku", prompt: "Fix login" }),
      }));
      expect(drafted.status).toBe(200);
      const prompt = prompts.at(-1) ?? "";
      expect(prompt.startsWith("Plan in tiny steps.")).toBe(true);
      expect(prompt).toContain("WHY / DONE-WHEN");
      expect(prompt).toContain("Answer with a single JSON object");
      expect(prompt).not.toContain(DEFAULT_COMPOSE_TEMPLATE.instructions);
    }, { compose });
  });
});
