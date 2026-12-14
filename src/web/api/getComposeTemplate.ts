import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const getComposeTemplate = (): Promise<ApiEnvelope> => api("/api/compose/template");
