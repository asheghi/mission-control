import { tmpdir } from "node:os";
import { COMPOSE_AGENT_LABELS } from "../COMPOSE_AGENT_LABELS";
import type { BinaryResolver, ComposeAgent, ComposeAgentId, ComposeModel, ProcessRunner } from "../types";
import { CLAUDE_MODELS } from "./CLAUDE_MODELS";
import { parseCodexModels } from "./parseCodexModels";
import { parseOpencodeModels } from "./parseOpencodeModels";

const LIST_TIMEOUT_MS = 30_000;

async function listModels(id: ComposeAgentId, binary: string, runner: ProcessRunner): Promise<readonly ComposeModel[]> {
  if (id === "claude") return CLAUDE_MODELS;
  const argv = id === "codex" ? [binary, "debug", "models"] : [binary, "models", "--verbose"];
  const result = await runner(argv, { cwd: tmpdir(), timeoutMs: LIST_TIMEOUT_MS });
  if (result.exitCode !== 0) return [];
  return id === "codex" ? parseCodexModels(result.stdout) : parseOpencodeModels(result.stdout);
}

/** Finds one agent CLI and asks it which models (and reasoning levels) it offers. */
export async function discoverAgent(id: ComposeAgentId, resolveBinary: BinaryResolver, runner: ProcessRunner): Promise<ComposeAgent> {
  const label = COMPOSE_AGENT_LABELS[id];
  const binary = resolveBinary(id);
  if (binary === null) return { id, label, available: false, models: [], problem: `\`${id}\` was not found on the server's PATH.` };
  try {
    const models = await listModels(id, binary, runner);
    if (models.length === 0) return { id, label, available: false, models, problem: `\`${id}\` did not list any models.` };
    return { id, label, available: true, models, problem: null };
  } catch {
    return { id, label, available: false, models: [], problem: `\`${id}\` could not be started.` };
  }
}
