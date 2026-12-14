import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const getAttachment = (id: number): Promise<ApiEnvelope> => api(`/api/attachments/${id}`);
