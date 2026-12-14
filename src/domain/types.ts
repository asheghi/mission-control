import type { PARTICIPANT_KINDS } from "./types/PARTICIPANT_KINDS";
import type { WORK_STATUSES } from "./types/WORK_STATUSES";
import type { PRIORITIES } from "./types/PRIORITIES";
import type { WORK_ITEM_TYPES } from "./types/WORK_ITEM_TYPES";
import type { STORED_ITEM_LINK_KINDS } from "./types/STORED_ITEM_LINK_KINDS";
import type { ITEM_RELATIONSHIP_NAMES } from "./types/ITEM_RELATIONSHIP_NAMES";
import type { ITEM_LINK_DIRECTIONS } from "./types/ITEM_LINK_DIRECTIONS";

export type ParticipantKind = (typeof PARTICIPANT_KINDS)[number];

export type WorkStatus = (typeof WORK_STATUSES)[number];

export type Priority = (typeof PRIORITIES)[number];

export type WorkItemType = (typeof WORK_ITEM_TYPES)[number];

export type StoredItemLinkKind = (typeof STORED_ITEM_LINK_KINDS)[number];

export type ItemRelationshipName = (typeof ITEM_RELATIONSHIP_NAMES)[number];

export type ItemLinkDirection = (typeof ITEM_LINK_DIRECTIONS)[number];

export type ParticipantId = number;

export type ItemId = number;

export type CommentId = number;

export type LabelId = number;

export type TokenId = number;

export type HistoryId = number;

export interface Actor {
  readonly participantId: ParticipantId;
  readonly name: string;
  readonly kind: ParticipantKind;
}

export interface Clock {
  now(): string;
}
