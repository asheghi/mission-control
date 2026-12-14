// Owned DTOs — the only shapes transports ever see. Database rows never cross
// the repository boundary un-mapped.
import type {
  ItemRelationshipName,
  ParticipantKind,
  Priority,
  WorkItemType,
  WorkStatus,
} from "../../domain/types";
import type { AttachmentKind } from "../../domain/attachments";

export interface ParticipantDto {
  readonly id: number;
  readonly name: string;
  readonly kind: ParticipantKind;
  readonly avatarColor: string;
  readonly createdAt: string;
}

export interface LabelDto {
  readonly id: number;
  readonly name: string;
  readonly color: string;
  readonly createdAt: string;
}

export interface AssigneeDto {
  readonly id: number;
  readonly name: string;
  readonly kind: ParticipantKind;
}

export interface ItemDto {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly status: WorkStatus;
  readonly priority: Priority;
  readonly type: WorkItemType;
  readonly assignee: AssigneeDto | null;
  readonly createdBy: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly closedAt: string | null;
  readonly parentId: number | null;
  /** Nonnegative sibling position; ordering is scoped to `parentId`. */
  readonly backlogPosition: number;
  readonly labels: LabelDto[];
  readonly commentCount: number;
  /** Calendar date (YYYY-MM-DD) or null. */
  readonly dueDate: string | null;
  /** Relative size in points, or null when not estimated. */
  readonly estimate: number | null;
}

/**
 * A non-hierarchical relationship between two items, named relative to the
 * item it was read from: `related`, `predecessor`, `successor`, `duplicate`,
 * or `duplicate_of`. `id` is the stored link, so removing a relationship only
 * ever needs this identifier.
 */
export interface ItemRelationshipDto {
  readonly id: number;
  readonly name: ItemRelationshipName;
  readonly item: ItemDto;
  readonly createdAt: string;
}

export interface MyWorkItemDto {
  readonly item: ItemDto;
  readonly assigned: boolean;
  readonly mentioned: boolean;
}

export interface CommentDto {
  readonly id: number;
  readonly itemId: number;
  readonly author: AssigneeDto;
  readonly body: string;
  readonly createdAt: string;
  /** When the body was last edited; null for an unedited comment. */
  readonly editedAt: string | null;
}

export interface HistoryEntryDto {
  readonly id: number;
  readonly itemId: number;
  readonly actorId: number;
  readonly actorName: string;
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
  readonly createdAt: string;
}

export interface TokenDto {
  readonly id: number;
  readonly participantId: number;
  readonly name: string;
  readonly tokenPrefix: string;
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
  readonly revokedAt: string | null;
}

/**
 * An attachment as every transport sees it.
 *
 * `storageKey` is deliberately absent. The key names an object in the backend
 * and is not a credential the caller needs; exposing it would leak the shape of
 * the storage layout into REST responses, MCP results, SSE frames, and logs.
 * Callers address an attachment by `id` and fetch bytes from `contentPath`.
 */
export interface AttachmentDto {
  readonly id: number;
  readonly itemId: number | null;
  readonly commentId: number | null;
  readonly filename: string;
  readonly mediaType: string;
  readonly kind: AttachmentKind;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly uploadedBy: AssigneeDto;
  readonly createdAt: string;
  readonly committedAt: string;
  /** Authenticated route that serves the bytes; the UI and MCP clients use this. */
  readonly contentPath: string;
}
