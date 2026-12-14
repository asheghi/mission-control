import { attachmentObjectUrls } from "./attachmentObjectUrls";

/** Release every outstanding URL. Called on sign-out and on teardown. */
export function releaseAllAttachmentObjectUrls(): void {
  for (const url of attachmentObjectUrls) URL.revokeObjectURL(url);
  attachmentObjectUrls.clear();
}
