// Filesystem BlobStore: the default backend. Objects live under one directory
// next to the database, so a board's bytes travel with its SQLite file.
//
// Two properties matter here and are enforced explicitly:
//
// - A key is a path *fragment* chosen by this application, never by a client.
//   `assertSafeKey` still re-checks it: a traversal in a key would write outside
//   the blob directory, and the cost of the check is one regex.
// - A write is a temp file plus an atomic rename, so a reader never observes a
//   partially written object and a crash leaves only a temp file to sweep.

/** Keys are `/`-separated shard segments; nothing else is allowed. */
export const SAFE_KEY = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
