import type { RequestOutcome } from "../logger";
import { STATUS_BY_CODE } from "./STATUS_BY_CODE";
import { boundedInteger } from "./boundedInteger";

export function httpStatusOutcome(status: number): RequestOutcome {
  if (status >= 200 && status < 300) return "ok";
  return STATUS_BY_CODE[status] ?? `HTTP_${boundedInteger(status, 100, 599, 500)}`;
}
