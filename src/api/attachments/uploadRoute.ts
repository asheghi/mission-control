import type { WorkboardService } from "../../app/workboard";
import { MAX_UPLOAD_BYTES } from "../../app/attachment-policy/MAX_UPLOAD_BYTES";
import { sniffPrefixBytes } from "../../app/attachment-policy/sniffPrefixBytes";
import { jsonSuccess } from "../response/jsonSuccess";
import { streamBody } from "../response/streamBody";
import { decodeFilenameHeader } from "./decodeFilenameHeader";
import type { AttachmentRouteDeps } from "./types";

export async function uploadRoute(
  ctx: { readonly request: Request; readonly actor: Parameters<WorkboardService["uploadAttachment"]>[0]; readonly requestId: string },
  deps: AttachmentRouteDeps,
  target: { itemId?: number; commentId?: number },
): Promise<Response> {
  // The declared type is read here but believed nowhere: the service verifies it
  // against the bytes before anything is stored.
  const declaredMediaType = ctx.request.headers.get("content-type") ?? "";
  const attachment = await deps.service.uploadAttachment(ctx.actor, {
    ...target,
    declaredMediaType,
    filename: decodeFilenameHeader(ctx.request.headers),
    body: streamBody(ctx.request, MAX_UPLOAD_BYTES, sniffPrefixBytes(declaredMediaType)),
  });
  return jsonSuccess(attachment, undefined, ctx.requestId, 201);
}
