/**
 * Loose shapes of the REST envelope `{ data, meta, error }`. The tests read
 * responses field by field; typing them once here keeps call sites free of
 * `any`. Every field is declared as present so a wrong assumption surfaces as
 * a failed assertion, not a type escape hatch.
 */
export interface ApiParticipant {
  readonly id: number;
  readonly name: string;
  readonly kind: string;
  readonly avatarColor: string;
}

export interface ApiLabel {
  readonly id: number;
  readonly name: string;
  readonly color: string;
}

export interface ApiItem {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly status: string;
  readonly priority: number;
  readonly commentCount: number;
  readonly assignee: ApiParticipant | null;
  readonly labels: readonly ApiLabel[];
  readonly estimate: number | null;
  readonly dueDate: string | null;
}

/** Fields shared by the rows of every list endpoint (items, participants, work, history, ...). */
export interface ApiRow extends ApiItem, ApiParticipant {
  readonly type: string;
  readonly label: ApiLabel;
  readonly open: number;
  readonly done: number;
  readonly item: ApiItem;
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
}

/** Fields of the object payloads (item detail, comment, participant, delete result, ...). */
export interface ApiInsights {
  readonly today: string;
  readonly totals: Readonly<Record<string, number>>;
  readonly byType: readonly ApiRow[];
  readonly byAssignee: readonly unknown[];
  readonly byLabel: readonly ApiRow[];
  readonly overdueItems: readonly ApiItem[];
  readonly dueSoonItems: readonly ApiItem[];
  readonly throughput: readonly unknown[];
  readonly activity: readonly unknown[];
}

export interface ApiObject extends ApiParticipant, ApiInsights {
  readonly item: ApiItem;
  readonly items: readonly ApiItem[];
  readonly changedFields: readonly string[];
  readonly history: readonly ApiRow[];
  readonly comments: readonly ApiComment[];
  readonly comment: ApiComment;
  readonly mentionedParticipants: readonly ApiParticipant[];
  readonly deleted: boolean;
  readonly editedAt: string | null;
  readonly body: string;
  readonly updated: readonly ApiItem[];
  readonly status: string;
}

export interface ApiComment {
  readonly id: number;
  readonly editedAt: string | null;
  readonly body: string;
  readonly author: ApiParticipant;
}

/**
 * `data` is an array for list endpoints and an object otherwise; an
 * intersection lets one envelope type serve both without `any`.
 */
export type ApiData = readonly ApiRow[] & ApiObject;

export interface ApiEnvelope {
  readonly data: ApiData;
  readonly meta: { readonly nextCursor: string };
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details: { readonly issues: readonly unknown[] };
  };
}
