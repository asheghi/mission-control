import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const listComposeAgents = (refresh = false): Promise<ApiEnvelope> =>
  api(refresh ? "/api/compose/agents?refresh=1" : "/api/compose/agents");
