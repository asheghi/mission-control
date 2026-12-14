import type { MutableRef } from "preact/hooks";
import type { SettledBurstQueue } from "../queue";
import type { AcceptedItemPatch, FieldName, FieldPatch, FieldValue, MutationMark } from "../reconciliation";
import type { DetailAttachment, DetailComment, DetailItem, DetailLabel, DetailParticipant, DetailPayload, DetailState } from "../types";

export type NoticeTone = "info" | "success" | "error";

/**
 * Every mutable cell the detail hooks share. They are refs, not state, because
 * the write queues and async continuations must read the latest value without
 * waiting for a render.
 */
export interface DetailRefs {
  readonly mountedRef: MutableRef<boolean>;
  readonly terminalRef: MutableRef<boolean>;
  readonly authFailureRef: MutableRef<() => void>;
  /**
   * Bumped whenever a write is accepted. A GET started before that bump carries
   * an older generation, so its response is stale by definition and must not be
   * published over state the server has already accepted.
   */
  readonly appliedGenerationRef: MutableRef<number>;
  /** The mutation marks carried by the last authoritative payload published. */
  readonly lastAppliedMarkRef: MutableRef<MutationMark>;
  readonly fetchSequenceRef: MutableRef<number>;
  readonly itemRef: MutableRef<DetailItem | null>;
  readonly participantsRef: MutableRef<readonly DetailParticipant[]>;
  readonly labelsRef: MutableRef<readonly DetailLabel[]>;
  readonly selectedLabelsRef: MutableRef<readonly string[]>;
  readonly titleDraftRef: MutableRef<string>;
  readonly bodyDraftRef: MutableRef<string>;
  readonly titleFocusedRef: MutableRef<boolean>;
  readonly bodyFocusedRef: MutableRef<boolean>;
  readonly titleTimerRef: MutableRef<number | null>;
  readonly bodyTimerRef: MutableRef<number | null>;
  readonly deleteConfirmedRef: MutableRef<boolean>;
  /** Every queue that must stop when the session or the view ends. */
  readonly stopWritesRef: MutableRef<(() => void)[]>;
  /** One queue per field, so a status write never blocks an assignee write. */
  readonly fieldQueuesRef: MutableRef<Map<FieldName, SettledBurstQueue<FieldPatch>>>;
  /**
   * The latest local intent per field. An entry exists exactly while a write
   * carrying that value is queued or in flight, and is removed the moment the
   * write that represents it is confirmed — accepted, or refused as this
   * field's current intent. It is what lets a newer choice survive every
   * response that crosses it on the wire.
   */
  readonly fieldIntentRef: MutableRef<Map<FieldName, FieldValue | undefined>>;
  /** Monotonic per-field write counter; a burst cannot finish after a later one. */
  readonly fieldWriteSeqRef: MutableRef<Map<FieldName, number>>;
  /** Set by a reconciling refresh that is allowed to publish the label chips. */
  readonly labelReconciledRef: MutableRef<boolean>;
  readonly titleQueueRef: MutableRef<SettledBurstQueue<string> | null>;
  readonly bodyQueueRef: MutableRef<SettledBurstQueue<string> | null>;
  readonly labelQueueRef: MutableRef<SettledBurstQueue<readonly string[]> | null>;
}

export interface DetailSession {
  /** Mounted, and not signed out. */
  readonly active: () => boolean;
  readonly failAuthentication: (caught: unknown) => boolean;
  /** Record an accepted write, so any older in-flight read is known to be stale. */
  readonly markApplied: (kind: MutationMark["kind"]) => MutationMark;
}

export interface DetailNotices {
  readonly notice: string;
  readonly announcement: string;
  readonly titleStatus: string;
  readonly bodyStatus: string;
  readonly labelNotice: string;
  readonly setNotice: (value: string, tone?: NoticeTone) => void;
  readonly setTitleStatus: (value: string) => void;
  readonly setBodyStatus: (value: string) => void;
  /** Silent variants for the per-keystroke "Edited" state. */
  readonly setTitleStatusQuiet: (value: string) => void;
  readonly setBodyStatusQuiet: (value: string) => void;
  readonly setLabelNotice: (value: string) => void;
}

/** The editable title and description text, which the user may be mid-way through typing. */
export interface DetailDrafts {
  readonly titleDraft: string;
  readonly bodyDraft: string;
  readonly setTitleDraftValue: (value: string) => void;
  readonly setBodyDraftValue: (value: string) => void;
}

/** The server-owned view of the item, plus the only functions allowed to publish it. */
export interface DetailServer {
  readonly item: DetailItem | null;
  readonly comments: readonly DetailComment[];
  readonly history: DetailState["history"];
  readonly parent: DetailItem | null;
  readonly children: readonly DetailItem[];
  readonly related: DetailState["related"];
  readonly predecessors: DetailState["predecessors"];
  readonly successors: DetailState["successors"];
  readonly duplicates: DetailState["duplicates"];
  readonly duplicateOf: DetailState["duplicateOf"];
  readonly participants: readonly DetailParticipant[];
  readonly labels: readonly DetailLabel[];
  readonly selectedLabelNames: readonly string[];
  readonly attachments: readonly DetailAttachment[];
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly notFound: boolean;
  readonly error: string;
  readonly publishItem: (next: DetailItem) => void;
  readonly publishParticipants: (next: readonly DetailParticipant[]) => void;
  readonly publishLabels: (next: readonly DetailLabel[]) => void;
  readonly publishSelectedLabels: (next: readonly string[]) => void;
  readonly publishAttachments: (next: readonly DetailAttachment[]) => void;
  readonly setComments: (update: (current: readonly DetailComment[]) => readonly DetailComment[]) => void;
  /** Replace the comment, history, hierarchy, and link lists from one authoritative payload. */
  readonly publishCollections: (detail: DetailPayload) => void;
  readonly setLoading: (value: boolean) => void;
  readonly setRefreshing: (value: boolean) => void;
  readonly setNotFound: (value: boolean) => void;
  readonly setError: (value: string) => void;
}

/** What each feature hook receives: the item id and every shared service. */
export interface DetailContext {
  readonly id: number | null;
  readonly refs: DetailRefs;
  readonly session: DetailSession;
  readonly notices: DetailNotices;
  readonly server: DetailServer;
  readonly drafts: DetailDrafts;
  readonly refresh: (background?: boolean, mutation?: MutationMark, options?: { readonly forceLabelSelection?: boolean }) => Promise<boolean>;
  readonly applyReturnedItem: (response: unknown, fields: AcceptedItemPatch) => void;
}
