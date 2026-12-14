import { FilesystemBlobStore } from "../../src/storage/fs/FilesystemBlobStore";
import type { BlobStore } from "../../src/storage/types";

/** Narrow a resolved store to the filesystem backend, failing the test otherwise. */
export function asFilesystemStore(store: BlobStore): FilesystemBlobStore {
  if (!(store instanceof FilesystemBlobStore)) throw new Error("expected the filesystem blob store");
  return store;
}
