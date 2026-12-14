export interface UploadItem {
  readonly id: string;
  readonly filename: string;
  readonly loaded: number;
  readonly total: number;
  readonly state: "queued" | "uploading" | "failed" | "done";
  readonly error: string;
}

/** One uploaded file and the attachment it became. */
export interface UploadedAttachment {
  readonly file: File;
  readonly id: number;
}

export interface AttachmentUploadState {
  readonly uploads: readonly UploadItem[];
  /** True while any upload is queued or in flight. */
  readonly busy: boolean;
  /** A message safe to show; empty when there is nothing to say. */
  readonly notice: string;
  readonly dismissNotice: () => void;
  /**
   * Upload files to an item. Resolves once every upload has settled, with each
   * successful file paired to the attachment it became.
   *
   * The pairing is by file, not by position: uploads finish out of order, so a
   * positional array would label a fast file with a slow file's attachment id —
   * and a failed upload would shift every later reference.
   */
  readonly uploadFiles: (itemId: number, files: readonly File[]) => Promise<readonly UploadedAttachment[]>;
  /** Files this build will accept, with a reason for each refusal. */
  readonly rejectUnsupported: (files: readonly File[]) => { accepted: File[]; rejected: string[] };
}
