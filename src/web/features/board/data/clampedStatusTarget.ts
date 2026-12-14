import type { WorkStatus } from "../../../../domain/types";
import { BOARD_STATUSES } from "../boardStatuses";

/** Return the status at offset, clamped to the board's first and last columns. */
export function clampedStatusTarget(status: WorkStatus, offset: number): WorkStatus {
  const currentIndex = BOARD_STATUSES.indexOf(status);
  const safeIndex = currentIndex < 0 ? 0 : currentIndex;
  const finiteOffset = Number.isFinite(offset) ? Math.trunc(offset) : 0;
  const targetIndex = Math.max(0, Math.min(BOARD_STATUSES.length - 1, safeIndex + finiteOffset));
  return BOARD_STATUSES[targetIndex] ?? BOARD_STATUSES[0];
}
