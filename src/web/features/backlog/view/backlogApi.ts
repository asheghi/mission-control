import { createItem } from "../../../api/createItem";
import { listBacklog } from "../../../api/listBacklog";
import { reorderItem } from "../../../api/reorderItem";
import type { BacklogApi } from "../hooks";

/**
 * The backlog endpoints, narrowed from the shared client. The view owns the one
 * API import for this feature; the hook takes these as arguments so its state
 * logic stays independent of how the requests are actually made.
 */
export const backlogApi: BacklogApi = {
  listBacklog: () => listBacklog(),
  createItem: (input) => createItem(input),
  reorderItem: (id, input) => reorderItem(id, input),
};
