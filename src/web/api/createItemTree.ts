import { api } from "./api";
import type { ApiEnvelope } from "./types";

/** Creates a whole tree of items in one all-or-nothing request. */
export const createItemTree = (input: Record<string, unknown>): Promise<ApiEnvelope> =>
  api("/api/items/tree", { method: "POST", body: input });
