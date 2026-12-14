import type { WorkStatus } from "../../../domain/types";

export const BOARD_COLUMN_LABELS: Record<WorkStatus, string> = {
  todo: "To do",
  doing: "Doing",
  blocked: "Blocked",
  done: "Done",
};
