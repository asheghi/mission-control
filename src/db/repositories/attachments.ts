export type AttachmentState = "pending" | "committed";

export interface AttachmentRow {
  readonly id: number;
  readonly item_id: number | null;
  readonly comment_id: number | null;
  readonly storage_key: string;
  readonly filename: string;
  readonly media_type: string;
  readonly size_bytes: number | null;
  readonly sha256: string | null;
  readonly state: AttachmentState;
  readonly created_by: number;
  readonly created_at: string;
  readonly committed_at: string | null;
}

/** Attachment row joined with its uploader's display identity. */
export interface AttachmentJoinedRow extends AttachmentRow {
  readonly created_by_name: string;
  readonly created_by_kind: "human" | "agent";
}

// --- Blob deletion queue -----------------------------------------------------

export interface BlobDeletionRow {
  readonly storage_key: string;
  readonly enqueued_at: string;
  readonly attempts: number;
  readonly last_error: string | null;
}
