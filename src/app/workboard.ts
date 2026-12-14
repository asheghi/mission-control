// WorkboardService — the only supported business entry point. REST, CLI,
// stdio MCP, and HTTP MCP all call these methods. Transports pass an Actor
// resolved by the auth service; request inputs never choose the actor.
//
// The class is a thin façade: each operation lives in its own module under
// `./service` and receives the shared context (db, clock, events).
import type { Database } from "bun:sqlite";
import type { Actor, Clock } from "../domain/types";
import { systemClock } from "../domain/types/systemClock";
import { NotFoundError } from "../domain/errors/NotFoundError";
import { listLabels } from "../db/repositories/labels/listLabels";
import { getParticipantById } from "../db/repositories/participants/getParticipantById";
import { listParticipants } from "../db/repositories/participants/listParticipants";
import type { BlobRange, BlobStore } from "../storage/types";
import { deleteAttachment as deleteAttachmentAction } from "./attachment-deletions";
import { AttachmentMaintenance } from "./attachment-maintenance";
import { getAttachment as getAttachmentRead } from "./attachment-reads/getAttachment";
import { listCommentAttachments as listCommentAttachmentsRead } from "./attachment-reads/listCommentAttachments";
import { listItemAttachments as listItemAttachmentsRead } from "./attachment-reads/listItemAttachments";
import { openAttachment as openAttachmentRead } from "./attachment-reads/openAttachment";
import type { UploadAttachmentInput } from "./attachment-support/types";
import { uploadAttachment } from "./attachment-uploads";
import { toLabelDto } from "./dto/toLabelDto";
import { toParticipantDto } from "./dto/toParticipantDto";
import type { AttachmentDto, CommentDto, ItemDto, LabelDto, ParticipantDto } from "./dto/types";
import type { EventPublisher } from "./events";
import { addComment } from "./service/addComment";
import { buildDetail } from "./service/buildDetail";
import { bulkUpdateItems } from "./service/bulkUpdateItems";
import { createItem } from "./service/createItem";
import { createItemTree } from "./service/createItemTree";
import { getComposeTemplate } from "./service/getComposeTemplate";
import { updateComposeTemplate } from "./service/updateComposeTemplate";
import { createLabel } from "./service/createLabel";
import { createParticipant } from "./service/createParticipant";
import { createRelationship } from "./service/createRelationship";
import { deleteComment } from "./service/deleteComment";
import { deleteItem } from "./service/deleteItem";
import { deleteLabel } from "./service/deleteLabel";
import { deleteRelationship } from "./service/deleteRelationship";
import { insights } from "./service/insights";
import { listBacklog } from "./service/listBacklog";
import { listItems } from "./service/listItems";
import { myWork } from "./service/myWork";
import { renameParticipant } from "./service/renameParticipant";
import { reorderItem } from "./service/reorderItem";
import { updateComment } from "./service/updateComment";
import { updateItem } from "./service/updateItem";
import { updateLabel } from "./service/updateLabel";
import { parseInput } from "../domain/validation/parseInput";
import { positiveIdSchema } from "../domain/validation/positiveIdSchema";
import type {
  BulkUpdateResult,
  ComposeTemplateDto,
  CreateItemTreeResult,
  InsightsDto,
  ItemDetailDto,
  ItemListResult,
  MyWorkResult,
  ReorderItemResult,
  ServiceContext,
  UpdateItemResult,
} from "./service/types";

export type { AttachmentTarget, UploadAttachmentInput } from "./attachment-support/types";
export type {
  BulkUpdateResult,
  ComposeTemplateDto,
  CreateItemTreeResult,
  InsightsDto,
  ItemDetailDto,
  ItemListResult,
  MyWorkResult,
  ReorderItemResult,
  UpdateItemResult,
} from "./service/types";

export interface WorkboardServiceOptions {
  /**
   * Where attachment bytes live. Optional so every existing caller keeps
   * working: the attachment methods then fail with a clear conflict rather than
   * pretending an upload succeeded.
   */
  readonly blobs?: BlobStore;
  /**
   * How many queued blob deletions one maintenance pass attempts. Bounded so a
   * large backlog cannot stall a startup or a request.
   */
  readonly blobDeletionBatch?: number;
}

export class WorkboardService {
  private readonly db: Database;
  private readonly clock: Clock;
  // Optional publisher; transports wire a broker to fan events out to SSE.
  private readonly events: EventPublisher | undefined;
  private readonly blobs: BlobStore | undefined;
  private readonly attachmentMaintenance: AttachmentMaintenance;
  private readonly ctx: ServiceContext;
  /**
   * Attachment ids whose upload is running right now.
   *
   * Age alone cannot prove an upload was abandoned: a 250 MiB video over a slow
   * link can legitimately take longer than any grace window, and deleting its
   * row mid-flight would break a live request. An in-process lease is the
   * accurate signal for the one case this can observe — an upload happening in
   * THIS process. A row left behind by a crash has no lease, so it is still
   * swept.
   */
  private readonly activeUploads = new Set<number>();
  constructor(
    db: Database,
    clock: Clock = systemClock,
    events?: EventPublisher,
    options: WorkboardServiceOptions = {},
  ) {
    this.db = db;
    this.clock = clock;
    this.events = events;
    this.blobs = options.blobs;
    this.attachmentMaintenance = new AttachmentMaintenance({
      db,
      clock,
      activeUploads: this.activeUploads,
      ...(options.blobs !== undefined ? { blobs: options.blobs } : {}),
      ...(options.blobDeletionBatch !== undefined ? { blobDeletionBatch: options.blobDeletionBatch } : {}),
    });
    this.ctx = { db, clock, events, drainBlobDeletions: () => this.drainBlobDeletions() };
  }

  // ------------------------------------------------------------------ reads

  listItems(actor: Actor, filter: unknown = {}): ItemListResult {
    return listItems(this.ctx, actor, filter);
  }

  getItem(_actor: Actor, itemId: number): ItemDetailDto {
    parseInput(positiveIdSchema, itemId);
    return buildDetail(this.db, itemId);
  }

  myWork(actor: Actor, filter: unknown = {}): MyWorkResult {
    return myWork(this.ctx, actor, filter);
  }

  getParticipant(_actor: Actor, participantId: number): ParticipantDto {
    const row = getParticipantById(this.db, participantId);
    if (row === null) throw new NotFoundError("Participant", participantId);
    return toParticipantDto(row);
  }

  listParticipants(_actor: Actor): readonly ParticipantDto[] {
    return listParticipants(this.db).map(toParticipantDto);
  }

  /** Every unfinished item in backlog order; deliberately unpaginated. */
  listBacklog(actor: Actor): readonly ItemDto[] {
    return listBacklog(this.ctx, actor);
  }

  listLabels(_actor: Actor): readonly LabelDto[] {
    return listLabels(this.db).map(toLabelDto);
  }

  // -------------------------------------------------------------- mutations

  createItem(actor: Actor, input: unknown): ItemDetailDto {
    return createItem(this.ctx, actor, input);
  }

  /** Creates a reviewed tree of new items in one transaction. */
  createItemTree(actor: Actor, input: unknown): CreateItemTreeResult {
    return createItemTree(this.ctx, actor, input);
  }

  /** The board-wide prompt template for composing items with an AI agent. */
  getComposeTemplate(_actor: Actor): ComposeTemplateDto {
    return getComposeTemplate(this.ctx);
  }

  updateComposeTemplate(actor: Actor, input: unknown): ComposeTemplateDto {
    return updateComposeTemplate(this.ctx, actor, input);
  }

  updateItem(actor: Actor, itemId: number, patch: unknown): UpdateItemResult {
    return updateItem(this.ctx, actor, itemId, patch);
  }

  /** One patch applied to many items in a single transaction (all or nothing). */
  bulkUpdateItems(actor: Actor, input: unknown): BulkUpdateResult {
    return bulkUpdateItems(this.ctx, actor, input);
  }

  deleteItem(actor: Actor, itemId: number): void {
    deleteItem(this.ctx, actor, itemId);
  }

  createRelationship(actor: Actor, itemId: number, input: unknown): ItemDetailDto {
    return createRelationship(this.ctx, actor, itemId, input);
  }

  deleteRelationship(actor: Actor, itemId: number, input: unknown): ItemDetailDto {
    return deleteRelationship(this.ctx, actor, itemId, input);
  }

  reorderItem(actor: Actor, itemId: number, input: unknown): ReorderItemResult {
    return reorderItem(this.ctx, actor, itemId, input);
  }

  addComment(actor: Actor, itemId: number, input: unknown): { comment: CommentDto; mentionedParticipants: readonly ParticipantDto[] } {
    return addComment(this.ctx, actor, itemId, input);
  }

  createParticipant(actor: Actor, input: unknown): ParticipantDto {
    return createParticipant(this.ctx, actor, input);
  }

  renameParticipant(actor: Actor, participantId: number, input: unknown): ParticipantDto {
    return renameParticipant(this.ctx, actor, participantId, input);
  }

  createLabel(actor: Actor, input: unknown): LabelDto {
    return createLabel(this.ctx, actor, input);
  }

  updateLabel(actor: Actor, labelId: number, input: unknown): LabelDto {
    return updateLabel(this.ctx, actor, labelId, input);
  }

  /** Removes a label everywhere, recording the removal in each item's history. */
  deleteLabel(actor: Actor, labelId: number): void {
    deleteLabel(this.ctx, actor, labelId);
  }

  // --------------------------------------------------------------- comments

  /** Only the author may edit a comment; mentions are re-resolved from the new body. */
  updateComment(actor: Actor, commentId: number, input: unknown): CommentDto {
    return updateComment(this.ctx, actor, commentId, input);
  }

  /** Only the author may delete a comment; its mentions and attachments cascade. */
  deleteComment(actor: Actor, commentId: number): void {
    deleteComment(this.ctx, actor, commentId);
  }

  // --------------------------------------------------------------- insights

  insights(actor: Actor, input: unknown = {}): InsightsDto {
    return insights(this.ctx, actor, input);
  }

  // ------------------------------------------------------------ attachments

  /** Store an uploaded file and attach it to an item or a comment. */
  uploadAttachment(actor: Actor, input: UploadAttachmentInput): Promise<AttachmentDto> {
    return uploadAttachment({
      db: this.db,
      clock: this.clock,
      events: this.events,
      blobs: this.blobs,
      activeUploads: this.activeUploads,
    }, actor, input);
  }

  /** Attachments on one work item, oldest first. */
  listItemAttachments(_actor: Actor, itemId: number): readonly AttachmentDto[] {
    return listItemAttachmentsRead(this.db, itemId);
  }

  /** Attachments on one comment, oldest first. */
  listCommentAttachments(_actor: Actor, commentId: number): readonly AttachmentDto[] {
    return listCommentAttachmentsRead(this.db, commentId);
  }

  /** Metadata for one attachment; never the storage key. */
  getAttachment(_actor: Actor, attachmentId: number): AttachmentDto {
    return getAttachmentRead(this.db, attachmentId);
  }

  /** Open an attachment's bytes for serving. */
  openAttachment(
    _actor: Actor,
    attachmentId: number,
    range?: BlobRange,
  ): Promise<{ attachment: AttachmentDto; body: ReadableStream<Uint8Array>; size: number; mediaType: string }> {
    return openAttachmentRead(this.db, this.blobs, attachmentId, range);
  }

  /**
   * Delete an attachment. The row goes first: once it is gone the file is no
   * longer reachable, and the trigger has already queued the object for
   * removal, so a failure to delete bytes leaves a retryable queue row rather
   * than a board that still serves a deleted file.
   */
  async deleteAttachment(_actor: Actor, attachmentId: number): Promise<void> {
    return deleteAttachmentAction(this.db, this.events, () => this.drainBlobDeletions(), attachmentId);
  }

  /**
   * Attempt queued blob deletions.
   *
   * Idempotent and safe to call anywhere: a delete that succeeds clears its
   * queue row, and a failure records the attempt and leaves the row for the
   * next pass. Never throws — maintenance must not fail a request.
   */
  drainBlobDeletions(): Promise<{ deleted: number; failed: number }> {
    return this.attachmentMaintenance.drainBlobDeletions();
  }

  sweepPendingAttachments(options: { readonly graceMs?: number } = {}): Promise<{ removed: number }> {
    return this.attachmentMaintenance.sweepPendingAttachments(options);
  }
}
