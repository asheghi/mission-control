import type { AgentChoice, ComposeAgent } from "./types";

const STORAGE_KEY = "workboard.compose.choice";

function stored(): Partial<AgentChoice> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) return {};
    const { agent, model, effort } = parsed as Record<string, unknown>;
    return {
      ...(typeof agent === "string" ? { agent } : {}),
      ...(typeof model === "string" ? { model } : {}),
      ...(typeof effort === "string" ? { effort } : {}),
    };
  } catch {
    return {};
  }
}

/**
 * The last agent/model/effort the person used, if still offered; otherwise
 * the first available agent and its first model at the CLI's default level.
 */
export const composePreferences = {
  resolve(agents: readonly ComposeAgent[]): AgentChoice | null {
    const last = stored();
    const usable = agents.filter((agent) => agent.available && agent.models.length > 0);
    const agent = usable.find((entry) => entry.id === last.agent) ?? usable[0];
    if (agent === undefined) return null;
    const model = agent.models.find((entry) => entry.id === last.model) ?? agent.models[0];
    if (model === undefined) return null;
    const effort = last.effort !== undefined && model.efforts.includes(last.effort) ? last.effort : (model.defaultEffort ?? "");
    return { agent: agent.id, model: model.id, effort };
  },
  save(choice: AgentChoice): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
    } catch {
      // Storage can be full or blocked; the choice just is not remembered.
    }
  },
};
