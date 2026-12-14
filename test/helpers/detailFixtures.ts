// Fixtures for the detail data parsers: complete, valid API payloads that each
// rejection test starts from and changes one field of, so a failure can never be
// blamed on a second, accidental difference.

/** A complete, valid participant exactly as the API projects one. */
function validParticipant(): Record<string, unknown> {
  return { id: 11, name: "reviewer", kind: "agent" };
}

/** A complete, valid label exactly as `GET /api/labels` returns one. */
function validLabel(): Record<string, unknown> {
  return { id: 3, name: "phase-e", color: "#3B82F6" };
}

/**
 * A complete, valid item exactly as `GET /api/items/:id` returns it. Every
 * rejection test starts from this and changes one field, so a failure can never
 * be blamed on a second, accidental difference.
 */
function validItem(): Record<string, unknown> {
  return {
    id: 7,
    title: "Migrate the detail view",
    body: "## Plan\n\nRewrite the legacy detail module.",
    status: "doing",
    type: "feature",
    backlogPosition: 2,
    priority: 2,
    assignee: validParticipant(),
    createdAt: "2024-05-01T10:00:00.000Z",
    updatedAt: "2024-05-02T11:30:00.000Z",
    closedAt: null,
    labels: [validLabel()],
  };
}

/** A copy of the valid item with one field replaced. */
function itemWith(field: string, value: unknown): Record<string, unknown> {
  return { ...validItem(), [field]: value };
}

/** A complete, valid comment exactly as the item read returns one. */
function validComment(): Record<string, unknown> {
  return {
    id: 21,
    author: validParticipant(),
    body: "Looks good to me.",
    createdAt: "2024-05-02T12:00:00.000Z",
  };
}

/** A complete, valid history entry exactly as the item read returns one. */
function validHistory(): Record<string, unknown> {
  return {
    id: 31,
    actorName: "admin",
    field: "status",
    oldValue: "todo",
    newValue: "doing",
    createdAt: "2024-05-02T11:30:00.000Z",
  };
}

/** The `GET /api/items/:id` envelope: `{ data: { item, comments, history } }`. */
function detailEnvelope(): Record<string, unknown> {
  return {
    data: {
      item: validItem(),
      parent: null,
      children: [],
      related: [],
      predecessors: [],
      successors: [],
      duplicates: [],
      duplicateOf: null,
      comments: [validComment()],
      history: [validHistory()],
    },
  };
}

/** A copy of the detail envelope with one top-level `data` key replaced. */
function detailWith(field: string, value: unknown): Record<string, unknown> {
  return { data: { ...(detailEnvelope().data as Record<string, unknown>), [field]: value } };
}

/** A valid detail envelope whose item has one field replaced. */
function detailWithItemField(field: string, value: unknown): Record<string, unknown> {
  return detailWith("item", itemWith(field, value));
}

/** A valid detail envelope whose single comment has one field replaced. */
function detailWithCommentField(field: string, value: unknown): Record<string, unknown> {
  return detailWith("comments", [{ ...validComment(), [field]: value }]);
}

/** A valid detail envelope whose single history entry has one field replaced. */
function detailWithHistoryField(field: string, value: unknown): Record<string, unknown> {
  return detailWith("history", [{ ...validHistory(), [field]: value }]);
}

/** The `{ data: item }` envelope a PATCH returns, plus `changedFields`. */
function patchEnvelope(): Record<string, unknown> {
  return { data: { ...validItem(), changedFields: ["title"] } };
}

/** Values no parser may ever accept as a record it can read fields from. */
const NOT_A_RECORD: readonly unknown[] = [null, undefined, 0, "", "nope", true, [], [validItem()], () => validItem()];

export const detailFixtures = {
  validParticipant,
  validLabel,
  validItem,
  itemWith,
  validComment,
  validHistory,
  detailEnvelope,
  detailWith,
  detailWithItemField,
  detailWithCommentField,
  detailWithHistoryField,
  patchEnvelope,
  NOT_A_RECORD,
};
