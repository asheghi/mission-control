import { NotFoundError } from "../../domain/errors/NotFoundError";

export function parseCommentIdParam(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new NotFoundError("comment", raw ?? "");
  }
  return id;
}
