import type { WorkStatus } from "../../../../domain/types";

export const DETAIL_STATUSES = ["todo", "doing", "blocked", "done"] as const satisfies readonly WorkStatus[];
