import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const listItemAttachments = (itemId: number): Promise<ApiEnvelope> => api(`/api/items/${itemId}/attachments`);
