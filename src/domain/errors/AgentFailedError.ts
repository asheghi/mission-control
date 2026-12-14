import { WorkboardError } from "./WorkboardError";

/** A local AI agent CLI ran but did not produce a usable answer. */
export class AgentFailedError extends WorkboardError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>) {
    super("AGENT_FAILED", message, details);
  }
}
