// The data directory can also be a source checkout (dev:board). Only ignore
// Workboard's own runtime paths at its root, never the whole directory.
export const DATA_GITIGNORE = [
  "# Workboard runtime data",
  "/workboard.sqlite",
  "/workboard.sqlite-wal",
  "/workboard.sqlite-shm",
  "/workboard.sqlite-journal",
  "/workboard.pid",
  "/workboard.restore.lock",
  "/workboard.storage.json",
  "/workboard.storage.json.tmp-*",
  "/blobs/",
  "",
].join("\n");
