import type { WorkStatus } from "../../../../domain/types";

// Statuses read exactly as they do on the board and in the list, so the same
// item never appears under two different names in one product.
export const BACKLOG_STATUS_LABELS: Readonly<Record<WorkStatus, string>> = {
  todo: "To do",
  doing: "Doing",
  blocked: "Blocked",
  done: "Done",
};
