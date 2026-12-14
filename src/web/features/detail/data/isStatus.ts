import type { WorkStatus } from "../../../../domain/types";
import { DETAIL_STATUSES } from "../constants/DETAIL_STATUSES";

export function isStatus(value: unknown): value is WorkStatus {
  return typeof value === "string" && DETAIL_STATUSES.some((status) => status === value);
}
