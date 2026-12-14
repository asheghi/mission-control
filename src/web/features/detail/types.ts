import type { DETAIL_ADD_RELATIONSHIP_NAMES } from "./constants/DETAIL_ADD_RELATIONSHIP_NAMES";
import type { AttachmentUploadState } from "./attachments";
import type {
  ItemRelationshipName,
  ParticipantKind,
  Priority,
  WorkItemType,
  WorkStatus,
} from "../../../domain/types";
import type { ViewComponentProps } from "../../shell/types";

export type DetailAddRelationshipName = (typeof DETAIL_ADD_RELATIONSHIP_NAMES)[number];

export type BodyTab = "preview" | "edit";

export interface DetailParticipant {
  readonly id: number;
  readonly name: string;
  readonly kind: ParticipantKind;
}

export interface DetailLabel {
  readonly id: number;
  readonly name: string;
  readonly color: string;
}

export interface DetailItem {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly status: WorkStatus;
  readonly type: WorkItemType;
  readonly backlogPosition: number;
  readonly priority: Priority;
  readonly assignee: DetailParticipant | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly closedAt: string | null;
  readonly parentId: number | null;
  readonly labels: readonly DetailLabel[];
  /** Calendar day (YYYY-MM-DD) the item is due, or null. */
  readonly dueDate: string | null;
  /** Story points, or null when unestimated. */
  readonly estimate: number | null;
}

export interface DetailComment {
  readonly id: number;
  readonly author: DetailParticipant;
  readonly body: string;
  readonly createdAt: string;
  /** When the author last edited the comment, or null if never. */
  readonly editedAt: string | null;
}

export interface DetailHistoryEntry {
  readonly id: number;
  readonly actorName: string;
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
  readonly createdAt: string;
}

export interface DetailRelationship {
  readonly id: number;
  readonly name: ItemRelationshipName;
  readonly item: DetailItem;
  readonly createdAt: string;
}

export interface DetailPayload {
  readonly item: DetailItem;
  readonly parent: DetailItem | null;
  readonly children: readonly DetailItem[];
  readonly related: readonly DetailRelationship[];
  readonly predecessors: readonly DetailRelationship[];
  readonly successors: readonly DetailRelationship[];
  readonly duplicates: readonly DetailRelationship[];
  readonly duplicateOf: DetailRelationship | null;
  readonly comments: readonly DetailComment[];
  readonly history: readonly DetailHistoryEntry[];
}

/**
 * One relationship group as the view renders it: the heading, the state field
 * that holds its rows, and how the group may be edited.
 *
 * `key` is the camel-case `DetailState` field, so a group and the state it
 * reads cannot drift apart. Every entry is a real key of the payload the
 * server sends — the seven names the API can report relative to an item.
 */
export interface RelationshipGroupSpec {
  readonly key: "related" | "predecessors" | "successors" | "duplicates";
  /** The relationship name, and so the label and the row's stable class. */
  readonly name: ItemRelationshipName;
  /**
   * True for the groups whose rows can be removed by `relationship.id`.
   *
   * A hierarchy row carries no link id: `parent` is one `parentId` on the item
   * and `children` are found by that field, so neither is a removable link. The
   * view checks this rather than inferring it from the name, so a group can
   * never be handed a remove button that has no id to call.
   */
  readonly removable: boolean;
}

export interface MentionTrigger {
  readonly start: number;
  readonly query: string;
}

export interface DiffOperation {
  readonly type: "ctx" | "add" | "del";
  readonly line: string;
}

export interface NormalizedLink {
  readonly href: string;
  readonly external: boolean;
}

export type InlineToken =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "strong"; readonly text: string }
  | { readonly kind: "em"; readonly text: string }
  | { readonly kind: "code"; readonly text: string }
  | { readonly kind: "link"; readonly text: string; readonly link: NormalizedLink }
  /**
   * Markdown image syntax (`![alt](url)`) pointing at an attachment on this
   * board. Only same-origin attachment routes become images: an external URL is
   * left as text, so a body can never make the browser fetch a third-party
   * resource or leak a referrer.
   */
  | { readonly kind: "image"; readonly text: string; readonly attachmentId: number };

export interface MentionState {
  readonly trigger: MentionTrigger;
  readonly options: readonly DetailParticipant[];
  readonly activeIndex: number;
}

/** One attachment as the detail view shows it. */
export interface DetailAttachment {
  readonly id: number;
  readonly filename: string;
  readonly mediaType: string;
  readonly kind: "image" | "video";
  readonly sizeBytes: number;
  readonly contentPath: string;
  readonly createdAt: string;
}

export interface DetailState {
  readonly id: number | null;
  readonly item: DetailItem | null;
  readonly comments: readonly DetailComment[];
  readonly history: readonly DetailHistoryEntry[];
  readonly parent: DetailItem | null;
  readonly children: readonly DetailItem[];
  readonly related: readonly DetailRelationship[];
  readonly predecessors: readonly DetailRelationship[];
  readonly successors: readonly DetailRelationship[];
  readonly duplicates: readonly DetailRelationship[];
  readonly duplicateOf: DetailRelationship | null;
  readonly participants: readonly DetailParticipant[];
  readonly labels: readonly DetailLabel[];
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly notFound: boolean;
  readonly error: string;
  readonly notice: string;
  readonly announcement: string;
  readonly titleDraft: string;
  readonly titleStatus: string;
  readonly bodyDraft: string;
  readonly bodyStatus: string;
  readonly bodyTab: BodyTab;
  readonly commentDraft: string;
  readonly commentBusy: boolean;
  readonly mention: MentionState | null;
  readonly labelDraft: string;
  readonly labelNotice: string;
  readonly selectedLabelNames: readonly string[];
  readonly labelsBusy: boolean;
  readonly deleting: boolean;
  readonly fieldsBusy: boolean;
  readonly relationshipsBusy: boolean;
  readonly expandedHistory: ReadonlySet<number>;
  /** Files already attached to this item. */
  readonly attachments: readonly DetailAttachment[];
  /** In-flight and settled uploads for this page. */
  readonly uploads: AttachmentUploadState;
  readonly openAttachment: (id: number) => void;
  readonly removeAttachment: (id: number) => void;
  readonly retry: () => void;
  /** Re-read the item in the background, keeping the page on screen. */
  readonly reload: () => void;
  readonly setTitleDraft: (value: string) => void;
  readonly flushTitle: () => Promise<void>;
  readonly setTitleFocused: (focused: boolean) => void;
  readonly setBodyDraft: (value: string) => void;
  readonly flushBody: () => Promise<void>;
  readonly setBodyFocused: (focused: boolean) => void;
  readonly setBodyTab: (tab: BodyTab) => void;
  readonly patchField: (patch: {
    status?: WorkStatus;
    type?: WorkItemType;
    priority?: Priority;
    assigneeId?: number | null;
    dueDate?: string | null;
    estimate?: number | null;
  }) => void;
  readonly setParent: (parentId: number | null) => Promise<boolean>;
  readonly createSubtask: (title: string) => Promise<boolean>;
  readonly addRelationship: (name: Exclude<ItemRelationshipName, "parent" | "child">, itemId: number) => Promise<boolean>;
  readonly removeRelationship: (relationshipId: number) => void;
  readonly setLabelDraft: (value: string) => void;
  readonly addLabel: (name: string) => void;
  readonly removeLabel: (name: string) => void;
  /** Replace the whole label set (the multi-select picker's change). */
  readonly setLabelNames: (names: readonly string[]) => void;
  readonly setCommentDraft: (value: string, caret: number) => void;
  readonly moveMention: (delta: number) => void;
  readonly closeMention: () => void;
  readonly chooseMention: (participant: DetailParticipant) => { value: string; caret: number } | null;
  readonly submitComment: () => void;
  /** Edit one of the signed-in participant's own comments. */
  readonly editComment: (commentId: number, body: string) => Promise<boolean>;
  /** Delete one of the signed-in participant's own comments. */
  readonly deleteComment: (commentId: number) => Promise<boolean>;
  readonly toggleHistory: (id: number) => void;
  /**
   * Flush pending edits, ask `confirm`, then delete. The default confirmation
   * is the browser's own; the view passes its AlertDialog.
   */
  readonly deleteItem: (confirm?: (id: number) => Promise<boolean>) => Promise<void>;
}

export type DetailViewProps = ViewComponentProps;
