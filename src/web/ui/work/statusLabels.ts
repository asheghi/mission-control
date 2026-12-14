import type { WorkStatus } from "../../../domain/types";

export const STATUS_LABELS: Readonly<Record<WorkStatus, string>> = {
  todo: "To do",
  doing: "In progress",
  blocked: "Blocked",
  done: "Done",
};
