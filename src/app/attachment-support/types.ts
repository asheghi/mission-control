import type { z } from "zod";
import type { attachmentTargetSchema } from "./attachmentTargetSchema";

/** Transport-neutral streamed bytes with bounded delivery and signature evidence. */
export interface StreamedUpload {
  readonly body: ReadableStream<Uint8Array>;
  readonly prefix: Promise<Uint8Array>;
  readonly finished: Promise<void>;
  readonly declaredBytes: number | null;
}

export type AttachmentTarget = z.infer<typeof attachmentTargetSchema>;

/** A streamed body plus everything needed to place it, supplied by a transport. */
export interface UploadAttachmentInput extends AttachmentTarget {
  /** The client's claim. Verified against sniffed bytes, never trusted. */
  readonly declaredMediaType: string;
  /** Display name only; sanitized before it is stored. */
  readonly filename: string | null;
  readonly body: StreamedUpload;
}
