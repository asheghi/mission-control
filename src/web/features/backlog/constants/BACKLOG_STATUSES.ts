import type { WorkStatus } from "../../../../domain/types";

/** The statuses a backlog row can carry; `done` items leave the backlog. */
export const BACKLOG_STATUSES: readonly WorkStatus[] = ["todo", "doing", "blocked"];
