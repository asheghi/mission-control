import type { Priority } from "../../../../domain/types";
import { DETAIL_PRIORITIES } from "../constants/DETAIL_PRIORITIES";

export function isPriority(value: unknown): value is Priority {
  return typeof value === "number" && DETAIL_PRIORITIES.some((priority) => priority === value);
}
