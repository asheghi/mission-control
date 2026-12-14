export const LIST_LIMITS = {
  pageSize: 25,
  exportPageSize: 100,
  /** The bulk endpoint accepts at most this many ids per (atomic) call. */
  bulkChunk: 200,
  searchDebounceMs: 250,
} as const;
