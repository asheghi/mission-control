import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const deleteAttachment = (id: number): Promise<ApiEnvelope> => api(`/api/attachments/${id}`, { method: "DELETE" });
