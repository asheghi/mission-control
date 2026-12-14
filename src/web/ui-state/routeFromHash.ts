/**
 * Collapse a hash into `{ name, id }`, ignoring any query string: the query
 * carries view state (list filters), so "#/list?status=doing" is the list view
 * and not a view named "list?status=doing". Unknown or hostile hashes (e.g.
 * "constructor") resolve to no name at all.
 */
export function routeFromHash(hash: unknown): { name: string | null; id: number | null } {
  const raw = typeof hash === "string" && hash !== "" ? hash : "#/backlog";
  const path = raw.replace(/^#\//, "").split("?")[0] ?? "";
  const segments = path.split("/");
  const name = segments[0] ?? "";
  if (name === "") return { name: null, id: null };
  if (name === "item") {
    const id = Number(segments[1]);
    return { name: "item", id: Number.isInteger(id) && id > 0 ? id : null };
  }
  return { name, id: null };
}
