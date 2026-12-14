import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const getMe = (): Promise<ApiEnvelope> => api("/api/me");
