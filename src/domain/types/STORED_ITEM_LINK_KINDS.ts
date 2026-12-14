// Stored relationship kinds. `related` is symmetric and stored once;
// `dependency` is stored predecessor -> successor; `duplicate` is stored
// duplicate -> original.
export const STORED_ITEM_LINK_KINDS = ["related", "dependency", "duplicate"] as const;
