/**
 * A complete, valid list item exactly as `GET /api/items` returns it after the
 * server's projection. Every rejection test starts from this and changes one
 * field, so a failure can never be blamed on a second, accidental difference.
 */
function validItem(): Record<string, unknown> {
  return {
    id: 7,
    title: "Migrate the list view",
    status: "doing",
    type: "bug",
    backlogPosition: 1,
    priority: 2,
    labels: [{ id: 3, name: "phase-d" }, { id: 9, name: "web" }],
    assignee: { id: 11, name: "reviewer", kind: "agent" },
  };
}

/** A copy of the valid item with one field replaced. */
function withField(field: string, value: unknown): Record<string, unknown> {
  return { ...validItem(), [field]: value };
}

/** A copy of the valid item with one field removed entirely. */
function withoutField(field: string): Record<string, unknown> {
  const { [field]: _omitted, ...rest } = validItem();
  return rest;
}

/**
 * A page response wrapping one or more rows and a cursor. The default covers the
 * common case (last page); pass a cursor explicitly to test pass-through, or
 * build the envelope literally to test an absent key.
 */
function page(data: unknown[], nextCursor: unknown = null): Record<string, unknown> {
  return { data, meta: { nextCursor } };
}

/**
 * A real server cursor: `encodeCursor([updatedAt, id])` — base64url of a JSON
 * tuple. Building it here rather than hard-coding a literal keeps this suite
 * honest about the alphabet the server actually emits.
 */
function serverCursor(updatedAt: string, id: number): string {
  return Buffer.from(JSON.stringify([updatedAt, id]), "utf8").toString("base64url");
}

const EVERY_FIELD = ["id", "title", "status", "type", "backlogPosition", "priority", "labels", "assignee"] as const;

export const listFixture = { validItem, withField, withoutField, page, serverCursor, EVERY_FIELD };
