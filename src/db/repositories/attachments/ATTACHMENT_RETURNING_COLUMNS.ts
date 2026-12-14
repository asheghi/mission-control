/** The same list without the `a.` alias: RETURNING rejects an aliased column. */
export const ATTACHMENT_RETURNING_COLUMNS =
  "id, item_id, comment_id, storage_key, filename, media_type, size_bytes, " +
  "sha256, state, created_by, created_at, committed_at";
