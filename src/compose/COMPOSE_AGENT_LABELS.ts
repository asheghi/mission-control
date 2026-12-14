import type { ComposeAgentId } from "./types";

export const COMPOSE_AGENT_LABELS: Readonly<Record<ComposeAgentId, string>> = {
  claude: "Claude Code",
  codex: "Codex",
  opencode: "OpenCode",
};
