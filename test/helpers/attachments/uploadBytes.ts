import { streamBody } from "../../../src/api/response/streamBody";
import type { ServiceFixture } from "./withAttachmentService";

/** Upload bytes the way a transport does: a streamed body plus a claimed type. */
export function uploadBytes(
  fixture: ServiceFixture,
  bytes: Uint8Array,
  declaredMediaType: string,
  options: { filename?: string | null; itemId?: number; commentId?: number; maxBytes?: number } = {},
) {
  const request = new Request("http://localhost/upload", {
    method: "POST",
    headers: { "content-type": declaredMediaType },
    body: new Blob([bytes]).stream(),
  });
  const maxBytes = options.maxBytes ?? 300 * 1024 * 1024;
  return fixture.service.uploadAttachment(fixture.actor, {
    ...(options.itemId !== undefined ? { itemId: options.itemId } : {}),
    ...(options.commentId !== undefined ? { commentId: options.commentId } : {}),
    declaredMediaType,
    filename: options.filename ?? "upload.bin",
    body: streamBody(request, maxBytes, 64),
  });
}
