import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const listLabels = (): Promise<ApiEnvelope> => api("/api/labels");
