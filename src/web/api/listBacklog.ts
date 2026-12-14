import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const listBacklog = (): Promise<ApiEnvelope> => api("/api/backlog");
