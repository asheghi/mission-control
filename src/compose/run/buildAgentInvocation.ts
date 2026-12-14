import { join } from "node:path";
import type { AgentInvocation, ComposeAgentId } from "../types";

// OpenCode's default agent may use every tool. This one, passed as inline
// config, may not run commands, edit files, fetch, search, or start subagents;
// reads outside the empty work directory need approval nobody can give in a
// headless run, so they are refused. (A blanket "*": "deny" makes runs hang.)
const OPENCODE_AGENT = "workboard-compose";
const OPENCODE_CONFIG = JSON.stringify({
  agent: {
    [OPENCODE_AGENT]: {
      mode: "primary",
      description: "Drafts work items as JSON without tools.",
      permission: { bash: "deny", edit: "deny", webfetch: "deny", websearch: "deny", task: "deny" },
    },
  },
});

export interface InvocationInput {
  readonly agent: ComposeAgentId;
  readonly binary: string;
  readonly model: string;
  readonly effort: string | null;
  readonly prompt: string;
  /** A private, empty scratch directory the agent runs in. */
  readonly workDir: string;
  /** Path of the JSON Schema file (Codex reads the schema from disk). */
  readonly schemaFile: string;
  readonly schemaJson: string;
}

/**
 * The exact command line for each CLI: non-interactive, no tools or a
 * read-only sandbox, no saved session, and structured JSON output wherever the
 * CLI supports it.
 */
export function buildAgentInvocation(input: InvocationInput): AgentInvocation {
  const { binary, model, effort, prompt } = input;
  switch (input.agent) {
    case "claude":
      return {
        argv: [
          binary, "-p", "--model", model, ...(effort !== null ? ["--effort", effort] : []),
          "--output-format", "json", "--json-schema", input.schemaJson,
          "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
        ],
        stdin: prompt,
      };
    case "codex": {
      const outputFile = join(input.workDir, "answer.json");
      return {
        argv: [
          binary, "exec", "--model", model, ...(effort !== null ? ["-c", `model_reasoning_effort="${effort}"`] : []),
          "--sandbox", "read-only", "--skip-git-repo-check", "--ephemeral", "--color", "never",
          "--output-schema", input.schemaFile, "--output-last-message", outputFile, "-",
        ],
        stdin: prompt,
        outputFile,
      };
    }
    case "opencode":
      // OpenCode takes the message as an argument; "--" keeps it from ever
      // being read as an option.
      return {
        argv: [
          binary, "run", "--model", model, ...(effort !== null ? ["--variant", effort] : []),
          "--agent", OPENCODE_AGENT, "--format", "json", "--", prompt,
        ],
        env: { OPENCODE_CONFIG_CONTENT: OPENCODE_CONFIG },
      };
  }
}
