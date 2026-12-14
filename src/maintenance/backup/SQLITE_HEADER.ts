// Task 17: backup, restore, and doctor.
//
// Backup uses SQLite's VACUUM INTO, which produces a consistent, compact
// snapshot even while the source database is live and WAL-backed — a naive
// file copy could tear across WAL frames. Restore validates the candidate
// file before touching anything and refuses to overwrite an existing
// database without an explicit --force.

export const SQLITE_HEADER = "SQLite format 3\0";
