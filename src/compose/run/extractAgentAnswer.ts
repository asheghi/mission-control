import { AgentFailedError } from "../../domain/errors/AgentFailedError";
import type { ComposeAgentId } from "../types";
import { parseJsonFromText } from "./parseJsonFromText";

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function fromClaude(stdout: string): unknown {
  const envelope = record(parseJsonFromText(stdout));
  if (envelope === null) return undefined;
  if (envelope.is_error === true) {
    const reason = typeof envelope.result === "string" ? envelope.result : "the run reported an error";
    throw new AgentFailedError(`Claude Code failed: ${reason.slice(0, 300)}`);
  }
  if (record(envelope.structured_output) !== null) return envelope.structured_output;
  return typeof envelope.result === "string" ? parseJsonFromText(envelope.result) : undefined;
}

function fromOpencode(stdout: string): unknown {
  // A JSON-lines event stream: the answer is the last text part.
  let answer: string | undefined;
  for (const line of stdout.split("\n")) {
    const event = record(parseJsonFromText(line));
    if (event === null) continue;
    const part = record(event.part);
    if (event.type === "text" && typeof part?.text === "string") answer = part.text;
    if (event.type === "error") {
      const message = record(event.error)?.message ?? record(record(event.error)?.data)?.message;
      throw new AgentFailedError(`OpenCode failed: ${typeof message === "string" ? message.slice(0, 300) : "the run reported an error"}`);
    }
  }
  return answer !== undefined ? parseJsonFromText(answer) : undefined;
}

/** The agent's JSON answer, from wherever its CLI puts it. */
export function extractAgentAnswer(agent: ComposeAgentId, stdout: string, outputFileText: string | null): unknown {
  const answer = agent === "claude"
    ? fromClaude(stdout)
    : agent === "codex"
      ? parseJsonFromText(outputFileText ?? "")
      : fromOpencode(stdout);
  if (answer === undefined) throw new AgentFailedError("The agent's answer was not valid JSON. Try again or pick another model.");
  return answer;
}
