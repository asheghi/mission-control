import type { WorkStatus } from "../../../domain/types";

export const BOARD_STATUSES = ["todo", "doing", "blocked", "done"] as const satisfies readonly WorkStatus[];
