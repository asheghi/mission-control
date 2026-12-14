// The All-work list's filter state: what lives in the URL hash, what falls back
// to local storage, and how a filter set becomes a `GET /api/items` query.
//
// Pure functions plus one small store, so the hash format and the query
// mapping are unit-tested without a browser. The format is a superset of the
// legacy `ui-state.js` one (`status`, `type`, `assignee`, `label`, `q`) with
// one addition: `due=overdue`, which the command palette links to and which
// becomes `dueBefore=<local today>` on the wire.
import type { ListFilters } from "../types";

export function emptyListFilters(): ListFilters {
  return { status: "", type: "", assignee: "", label: "", q: "", due: "" };
}
