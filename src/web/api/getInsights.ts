import { api } from "./api";
import { withQuery } from "./withQuery";
import type { ApiEnvelope, QueryParams } from "./types";

export const getInsights = (params?: QueryParams): Promise<ApiEnvelope> => api(withQuery("/api/insights", params));
