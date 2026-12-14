// Where a board's attachment bytes live, and how that choice is remembered.
//
// The choice is written by `init` into a small JSON file next to the database
// rather than into SQLite, because `doctor`, `backup`, and `restore` must reach
// the same backend as `serve` even when they open the database read-only or
// replace it entirely. A file beside the data directory is the one place every
// command already looks.
//
// Secrets are deliberately not written here. An S3 access key and secret come
// from the environment, because a config file next to the database is the kind
// of thing that gets copied, committed, or mailed around; Bun reads the
// standard S3_*/AWS_* variables itself.

export const STORAGE_CONFIG_FILENAME = "workboard.storage.json";
