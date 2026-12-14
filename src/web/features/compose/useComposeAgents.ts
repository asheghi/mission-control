import { useCallback, useState } from "preact/hooks";
import { listComposeAgents } from "../../api/listComposeAgents";
import { safeErrorMessage } from "../../shell/safe-error";
import type { ComposeAgent } from "./types";

export interface ComposeAgentsState {
  readonly agents: readonly ComposeAgent[] | null;
  readonly enabled: boolean;
  readonly loading: boolean;
  readonly error: string;
  readonly load: (refresh?: boolean) => Promise<readonly ComposeAgent[]>;
}

/** The server's agent list, fetched on first open and on "Rescan". */
export function useComposeAgents(): ComposeAgentsState {
  const [agents, setAgents] = useState<readonly ComposeAgent[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (refresh = false): Promise<readonly ComposeAgent[]> => {
    setLoading(true);
    setError("");
    try {
      const data = (await listComposeAgents(refresh)).data as { enabled: boolean; agents: ComposeAgent[] };
      setEnabled(data.enabled);
      setAgents(data.agents);
      return data.agents;
    } catch (caught) {
      setError(safeErrorMessage(caught));
      return [];
    } finally {
      setLoading(false);
    }
  }, []);
  return { agents, enabled, loading, error, load };
}
