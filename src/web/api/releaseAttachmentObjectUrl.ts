import { attachmentObjectUrls } from "./attachmentObjectUrls";

export function releaseAttachmentObjectUrl(url: string | null | undefined): void {
  if (!url || !attachmentObjectUrls.has(url)) return;
  URL.revokeObjectURL(url);
  attachmentObjectUrls.delete(url);
}
