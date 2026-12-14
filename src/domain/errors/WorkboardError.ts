import type { WorkboardErrorCode } from "../errors";

export class WorkboardError extends Error {
  constructor(
    public readonly code: WorkboardErrorCode,
    message: string,
    public readonly details?: Readonly<Record<string, unknown>>,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}
