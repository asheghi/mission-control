/**
 * Loose shape of the JSON that MCP tools and `--json` CLI commands print.
 * Tests read these payloads field by field; typing them once here keeps the
 * call sites free of `any`. Fields are deliberately all present, so a wrong
 * assumption surfaces as a failed assertion rather than a type escape hatch.
 */
export interface WorkItemJson {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly status: string;
  readonly createdBy: number;
  readonly commentCount: number;
  readonly assignee: { readonly name: string } | null;
  readonly labels: readonly { readonly name: string }[];
}

export interface WorkPayload {
  readonly item: WorkItemJson;
  /** `list` rows are items, `my_work` rows wrap one in `item`: both carry an id. */
  readonly items: readonly { readonly id: number; readonly item: { readonly id: number } }[];
  readonly comments: readonly unknown[];
  readonly comment: { readonly body: string; readonly author: { readonly id: number } };
  readonly mentionedParticipants: readonly unknown[];
  readonly changedFields: readonly string[];
  readonly history: readonly unknown[];
  readonly nextCursor: string | null;
}

export function parseWorkPayload(text: string): WorkPayload {
  return JSON.parse(text) as WorkPayload;
}
