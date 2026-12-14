import { mapErrorWithReport } from "./mapErrorWithReport";
import { reportUnexpectedError } from "./reportUnexpectedError";

export function mapError(error: unknown, requestId: string): Response {
  return mapErrorWithReport(error, requestId, reportUnexpectedError);
}
