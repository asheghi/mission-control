import type { WorkStatus } from "../../../domain/types";

export const LIST_STATUSES = ["todo", "doing", "blocked", "done"] as const satisfies readonly WorkStatus[];
