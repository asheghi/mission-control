import type { WorkStatus } from "../../../domain/types";

/**
 * Statuses that belong to the backlog. `done` items are terminal and are never
 * part of backlog ordering.
 */
export const UNFINISHED_STATUSES: readonly WorkStatus[] = ["todo", "doing", "blocked"];
