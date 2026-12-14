import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentFailedError } from "../domain/errors/AgentFailedError";
import { ConflictError } from "../domain/errors/ConflictError";
import { ValidationError } from "../domain/errors/ValidationError";
import { parseInput } from "../domain/validation/parseInput";
import { COMPOSE_AGENT_IDS } from "./COMPOSE_AGENT_IDS";
import { composeRequestSchema } from "./composeRequestSchema";
import { discoverAgent } from "./discovery/discoverAgent";
import { resolveBinaryOnPath } from "./discovery/resolveBinaryOnPath";
import { buildAgentInvocation } from "./run/buildAgentInvocation";
import { buildComposePrompt } from "./run/buildComposePrompt";
import { composeOutputJsonSchema } from "./run/composeOutputJsonSchema";
import { extractAgentAnswer } from "./run/extractAgentAnswer";
import { normalizeDraftItems } from "./run/normalizeDraftItems";
import { runProcess } from "./run/runProcess";
import type { BinaryResolver, ComposeAgent, ComposeContext, ComposeDraft, ComposeRequest, ComposeServiceOptions, ProcessRunner } from "./types";

/**
 * Drafts work items with a local AI agent CLI (Claude Code, Codex, OpenCode).
 * It only proposes: the draft goes back to the person, who reviews it and
 * creates the items through the ordinary service.
 */
export class ComposeService {
  private readonly runner: ProcessRunner;
  private readonly resolveBinary: BinaryResolver;
  private readonly timeoutMs: number;
  private readonly discoveryTtlMs: number;
  private readonly maxConcurrent: number;
  private discovery: { at: number; agents: Promise<readonly ComposeAgent[]> } | null = null;
  private running = 0;

  constructor(options: ComposeServiceOptions = {}) {
    this.runner = options.runner ?? runProcess;
    this.resolveBinary = options.resolveBinary ?? resolveBinaryOnPath;
    this.timeoutMs = options.timeoutMs ?? 5 * 60_000;
    this.discoveryTtlMs = options.discoveryTtlMs ?? 10 * 60_000;
    this.maxConcurrent = options.maxConcurrent ?? 2;
  }

  /** Installed agents and their models; cached, since listing spawns CLIs. */
  listAgents(refresh = false): Promise<readonly ComposeAgent[]> {
    const cached = this.discovery;
    if (!refresh && cached !== null && Date.now() - cached.at < this.discoveryTtlMs) return cached.agents;
    const agents = Promise.all(COMPOSE_AGENT_IDS.map((id) => discoverAgent(id, this.resolveBinary, this.runner)));
    this.discovery = { at: Date.now(), agents };
    return agents;
  }

  /** Reads the request's parent id, so the caller can load context for it. */
  parentIdOf(input: unknown): number | null {
    return parseInput(composeRequestSchema, input).parentId;
  }

  async compose(input: unknown, context: ComposeContext, signal?: AbortSignal): Promise<ComposeDraft> {
    const request = parseInput(composeRequestSchema, input);
    const binary = await this.checkChoice(request);
    if (this.running >= this.maxConcurrent) throw new ConflictError("Another composition is still running. Try again when it finishes.");
    this.running += 1;
    const workDir = mkdtempSync(join(tmpdir(), "workboard-compose-"));
    const started = Date.now();
    try {
      const schemaJson = JSON.stringify(composeOutputJsonSchema());
      const schemaFile = join(workDir, "schema.json");
      writeFileSync(schemaFile, schemaJson);
      const prompt = buildComposePrompt(request.prompt, context);
      const invocation = buildAgentInvocation({ ...request, binary, prompt, workDir, schemaFile, schemaJson });
      const result = await this.runner(invocation.argv, {
        cwd: workDir,
        timeoutMs: this.timeoutMs,
        ...(invocation.stdin !== undefined ? { stdin: invocation.stdin } : {}),
        ...(invocation.env !== undefined ? { env: invocation.env } : {}),
        ...(signal !== undefined ? { signal } : {}),
      });
      if (result.aborted) throw new AgentFailedError("The composition was cancelled.");
      if (result.timedOut) throw new AgentFailedError(`The agent did not answer within ${String(Math.round(this.timeoutMs / 1000))} seconds.`);
      const outputText = invocation.outputFile !== undefined ? await Bun.file(invocation.outputFile).text().catch(() => null) : null;
      if (result.exitCode !== 0 && outputText === null && result.stdout.trim() === "") {
        throw new AgentFailedError(`The agent exited with code ${String(result.exitCode)}.`, { stderr: result.stderr.trim().slice(-600) });
      }
      const answer = extractAgentAnswer(request.agent, result.stdout, outputText);
      const answerRecord = typeof answer === "object" && answer !== null ? (answer as { items?: unknown; notes?: unknown }) : {};
      const labels = new Map(context.labels.map((name) => [name.toLowerCase(), name]));
      const items = normalizeDraftItems(answerRecord.items, labels, context.parent !== null);
      if (items.length === 0) throw new AgentFailedError("The agent did not propose any work items. Try a more specific prompt.");
      const notes = typeof answerRecord.notes === "string" ? answerRecord.notes.trim().slice(0, 2000) : "";
      return { items, notes, agent: request.agent, model: request.model, effort: request.effort, parentId: request.parentId, durationMs: Date.now() - started };
    } finally {
      this.running -= 1;
      rmSync(workDir, { recursive: true, force: true });
    }
  }

  /** The agent must be installed, and model and effort must be ones it listed. */
  private async checkChoice(request: ComposeRequest): Promise<string> {
    const agent = (await this.listAgents()).find((entry) => entry.id === request.agent);
    const binary = this.resolveBinary(request.agent);
    if (agent === undefined || !agent.available || binary === null) {
      throw new ValidationError(`The ${request.agent} agent is not available on this server.`);
    }
    const model = agent.models.find((entry) => entry.id === request.model);
    if (model === undefined) throw new ValidationError(`${agent.label} does not offer the model "${request.model}".`);
    if (request.effort !== null && !model.efforts.includes(request.effort)) {
      throw new ValidationError(`${model.label} does not support the reasoning level "${request.effort}".`);
    }
    return binary;
  }
}
