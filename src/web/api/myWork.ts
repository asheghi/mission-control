import { api } from "./api";
import { withQuery } from "./withQuery";
import type { ApiEnvelope, QueryParams } from "./types";

export const myWork = (params?: QueryParams): Promise<ApiEnvelope> => api(withQuery("/api/me/work", params));
