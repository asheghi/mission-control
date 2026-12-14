import { expect } from "bun:test";

/**
 * Asserts that `promise` rejects, optionally with a message matching `pattern`.
 * Bun types `expect(...).rejects.toThrow()` as returning void, which makes the
 * `await` the assertion needs look like a lint error; this wraps it as a real
 * promise instead.
 */
export async function expectRejects(promise: Promise<unknown>, pattern?: RegExp): Promise<void> {
  let rejected = false;
  let message = "";
  try {
    await promise;
  } catch (error) {
    rejected = true;
    message = error instanceof Error ? error.message : String(error);
  }
  expect(rejected, "expected the promise to reject").toBe(true);
  if (pattern !== undefined) expect(message).toMatch(pattern);
}
