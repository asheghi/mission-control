import type { LoggerOptions, Logger } from "../logger";
import { writeJsonLineToStderr } from "./writeJsonLineToStderr";
import { normalizeRequestLogRecord } from "./normalizeRequestLogRecord";

export function createLogger(options: LoggerOptions = {}): Logger {
  const sink = options.sink ?? writeJsonLineToStderr;
  return {
    logRequest(record): void {
      const line = JSON.stringify(normalizeRequestLogRecord(record));
      try {
        sink(line);
      } catch {
        // Logging must not change the response or emit a second, unsafe record.
      }
    },
  };
}
