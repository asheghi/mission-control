import { NotFoundError } from "../../domain/errors/NotFoundError";

export function parseIdParam(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new NotFoundError("item", raw ?? "");
  }
  return id;
}
