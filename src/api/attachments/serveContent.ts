import type { WorkboardService } from "../../app/workboard";
import { parseIdParam } from "../items/parseIdParam";
import { contentHeaders } from "./contentHeaders";
import { ifRangeMatches } from "./ifRangeMatches";
import { parseRangeHeader } from "./parseRangeHeader";
import { rangeNotSatisfiable } from "./rangeNotSatisfiable";
import { resolveRange } from "./resolveRange";
import type { AttachmentRouteDeps } from "./types";

/**
 * Serve an attachment's bytes.
 *
 * Ranges are supported because a browser will not seek in a video without them:
 * without `Accept-Ranges` it either re-downloads the whole file or refuses to
 * play past the buffered window.
 */
export async function serveContent(
  ctx: { readonly request: Request; readonly params: Record<string, string>; readonly actor: Parameters<WorkboardService["openAttachment"]>[0]; readonly requestId: string },
  deps: AttachmentRouteDeps,
  headOnly: boolean,
): Promise<Response> {
  const id = parseIdParam(ctx.params.id);
  // A HEAD describes the resource; it must not honour Range. A server that
  // answers HEAD with 206 and a partial length makes a client believe the
  // resource is shorter than it is.
  //
  // `If-Range` is honoured by refusing to honour `Range`: when the validator
  // does not match what we would send, the correct answer is the full
  // representation, which is what returning null here produces. Without this a
  // client resuming a download against changed content would silently splice
  // two different versions together.
  const rangeHeader = ctx.request.headers.get("range");
  const ifRange = ctx.request.headers.get("if-range");

  // The size has to be known before a range can be resolved, so metadata is read
  // first; the body is only opened once the offsets are decided.
  const attachment = deps.service.getAttachment(ctx.actor, id);

  // `If-Range` is honoured by declining to honour `Range`: when the validator
  // does not describe the current bytes, the correct answer is the full
  // representation. Answering 206 anyway would let a client resuming a download
  // splice two different versions of a file together. The attachment's sha256 is
  // the validator, and it is also served as a strong ETag.
  const parsedRange =
    headOnly || rangeHeader === null || (ifRange !== null && !ifRangeMatches(ifRange, attachment.sha256))
      ? null
      : parseRangeHeader(rangeHeader);
  const requested = parsedRange === null ? null : resolveRange(parsedRange, attachment.sizeBytes);
  if (parsedRange !== null && requested === null) {
    return rangeNotSatisfiable(attachment.sizeBytes, ctx.requestId);
  }

  const opened = await deps.service.openAttachment(ctx.actor, id, requested ?? undefined);
  const headers = contentHeaders(opened.attachment, opened.mediaType, ctx.requestId);
  const total = opened.size;

  if (headOnly) {
    // A HEAD must not pull the body, but must report the same metadata.
    await opened.body.cancel("head request").catch(() => {});
  }

  // `Content-Length` is set only where the body is empty, because a streamed
  // body from a bridged Node stream — the filesystem backend — is sent chunked
  // and Bun drops an explicit length. Asserting one anyway would be a lie the
  // client might act on. `Content-Range` carries the offsets a client needs to
  // seek, and every response is correctly delimited either way.
  if (requested === null) {
    if (headOnly) headers.set("Content-Length", String(total));
    return new Response(headOnly ? null : opened.body, { status: 200, headers });
  }

  headers.set("Content-Range", `bytes ${requested.start}-${requested.endInclusive}/${total}`);
  if (headOnly) {
    headers.set("Content-Length", String(requested.endInclusive - requested.start + 1));
  }
  return new Response(headOnly ? null : opened.body, { status: 206, headers });
}
