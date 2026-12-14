import { publicErrorMessage } from "../public-errors/publicErrorMessage";

export function safeErrorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  return publicErrorMessage(error, fallback);
}
