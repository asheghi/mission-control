/**
 * A complete, valid board item exactly as the REST API returns it after the
 * board's own projection. Tests start from this and mutate one field, so a
 * rejection can never be blamed on a second, accidental difference.
 */
function validItem(): Record<string, unknown> {
  return {
    id: 7,
    title: "Ship the typed board",
    status: "doing",
    type: "user_story",
    backlogPosition: 3,
    priority: 2,
    labels: [{ id: 3, name: "phase-c" }, { id: 9, name: "web" }],
    commentCount: 4,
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

const EVERY_FIELD = ["id", "title", "status", "type", "backlogPosition", "priority", "labels", "commentCount", "assignee"] as const;

export const boardFixture = { validItem, withField, withoutField, EVERY_FIELD };
