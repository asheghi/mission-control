import { isTerminalAuthError } from "./isTerminalAuthError";

export function reportTerminalAuthError(error: unknown): boolean {
  if (!isTerminalAuthError(error)) return false;
  window.dispatchEvent(new CustomEvent("workboard:authentication-failed"));
  return true;
}
