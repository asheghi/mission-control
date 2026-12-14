import { api } from "./api";
import { withQuery } from "./withQuery";
import type { ApiEnvelope, QueryParams } from "./types";

export const listItems = (params?: QueryParams): Promise<ApiEnvelope> => api(withQuery("/api/items", params));
