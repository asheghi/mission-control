import type { WorkStatus } from "../../../../domain/types";
import { BOARD_STATUSES } from "../boardStatuses";

export function isWorkStatus(value: unknown): value is WorkStatus {
  return typeof value === "string" && BOARD_STATUSES.some((status) => status === value);
}
