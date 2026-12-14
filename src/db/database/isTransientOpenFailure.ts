export function isTransientOpenFailure(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /unable to open database file|database is locked|SQLITE_BUSY|SQLITE_CANTOPEN/i.test(message);
}
