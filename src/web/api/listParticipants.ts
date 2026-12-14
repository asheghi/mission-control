import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const listParticipants = (): Promise<ApiEnvelope> => api("/api/participants");
