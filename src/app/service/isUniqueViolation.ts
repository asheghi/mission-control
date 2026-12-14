/** True for SQLite's UNIQUE constraint failures, which map to a 409. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint/.test(error.message);
}
