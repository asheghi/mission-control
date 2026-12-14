import { ValidationError } from "../../domain/errors/ValidationError";
import { readBodyText } from "./readBodyText";

/**
 * Parses a JSON request body with a hard size bound. Oversized, empty, and
 * malformed bodies map to stable WorkboardErrors (413/400).
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const text = await readBodyText(request, maxBytes);
  if (text.trim().length === 0) {
    throw new ValidationError("A JSON request body is required.");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ValidationError("Malformed JSON body.");
  }
}
