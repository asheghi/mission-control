import type { BlobStore } from "../../../src/storage/types";

/** A store that refuses every delete, to prove the durable queue record survives. */
export function refusingBlobStore(): BlobStore {
  return {
    put: () => Promise.reject(new Error("unused")),
    open: () => Promise.resolve(null),
    stat: () => Promise.resolve(null),
    delete: () => Promise.reject(new Error("backend unavailable")),
    listKeys: () => ({
      [Symbol.asyncIterator]: () => ({ next: () => Promise.resolve({ done: true as const, value: undefined }) }),
    }),
  };
}
