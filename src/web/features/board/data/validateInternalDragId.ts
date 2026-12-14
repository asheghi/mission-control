import { isPositiveId } from "../../../lib/isPositiveId";

/** Accept a drop only when its canonical payload matches the active internal drag. */
export function validateInternalDragId(payload: unknown, activeDragId: number | null): number | null {
  if (!isPositiveId(activeDragId) || typeof payload !== "string" || !/^\d+$/.test(payload)) return null;
  const payloadId = Number(payload);
  return isPositiveId(payloadId) && payload === String(payloadId) && payloadId === activeDragId ? payloadId : null;
}
