import { WorkboardError } from "./WorkboardError";

export class NotFoundError extends WorkboardError {
  constructor(resource: string, id?: number | string) {
    super("NOT_FOUND", id === undefined ? `${resource} was not found.` : `${resource} ${id} was not found.`);
  }
}
