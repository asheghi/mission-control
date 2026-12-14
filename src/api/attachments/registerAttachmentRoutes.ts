// Attachment routes: upload bytes, list metadata, serve content, delete.
//
// Two transport decisions are deliberate:
//
// - One raw body per file, rather than `multipart/form-data`. Multipart exists
//   to carry several fields plus files in one request; here each request is one
//   file with two headers' worth of metadata, and a streaming multipart parser
//   is a large, security-sensitive piece of code to hand-write for no gain.
//   It also lets the browser upload a dropped folder as independent requests
//   with their own progress and retries.
// - Content is served only through this authenticated route, never from a
//   public object URL, so revoking a token revokes access to the bytes.
import { ValidationError } from "../../domain/errors/ValidationError";
import { parseIdParam } from "../items/parseIdParam";
import { jsonSuccess } from "../response/jsonSuccess";
import type { HttpRouter } from "../router";
import { serveContent } from "./serveContent";
import type { AttachmentRouteDeps } from "./types";
import { uploadRoute } from "./uploadRoute";

export function registerAttachmentRoutes(router: HttpRouter, deps: AttachmentRouteDeps): void {
  router.add("POST", "/api/items/:id/attachments", async (ctx) => {
    return uploadRoute(ctx, deps, { itemId: parseIdParam(ctx.params.id) });
  });

  router.add("POST", "/api/comments/:id/attachments", async (ctx) => {
    return uploadRoute(ctx, deps, { commentId: parseIdParam(ctx.params.id) });
  });

  router.add("POST", "/api/attachments", async (ctx) => {
    // A convenient alias for callers that already know the target: the same
    // body, with the parent named by a query parameter.
    const itemId = ctx.url.searchParams.get("itemId");
    const commentId = ctx.url.searchParams.get("commentId");
    if (itemId !== null && commentId !== null) {
      throw new ValidationError("Provide exactly one of itemId or commentId.");
    }
    if (itemId !== null) return uploadRoute(ctx, deps, { itemId: parseIdParam(itemId) });
    if (commentId !== null) return uploadRoute(ctx, deps, { commentId: parseIdParam(commentId) });
    throw new ValidationError("Provide exactly one of itemId or commentId.");
  });

  router.add("GET", "/api/items/:id/attachments", (ctx) => {
    return jsonSuccess(deps.service.listItemAttachments(ctx.actor, parseIdParam(ctx.params.id)), undefined, ctx.requestId);
  });

  router.add("GET", "/api/comments/:id/attachments", (ctx) => {
    return jsonSuccess(deps.service.listCommentAttachments(ctx.actor, parseIdParam(ctx.params.id)), undefined, ctx.requestId);
  });

  router.add("GET", "/api/attachments/:id", (ctx) => {
    return jsonSuccess(deps.service.getAttachment(ctx.actor, parseIdParam(ctx.params.id)), undefined, ctx.requestId);
  });

  router.add("GET", "/api/attachments/:id/content", async (ctx) => {
    return serveContent(ctx, deps, false);
  });

  router.add("HEAD", "/api/attachments/:id/content", async (ctx) => {
    return serveContent(ctx, deps, true);
  });

  router.add("DELETE", "/api/attachments/:id", async (ctx) => {
    const id = parseIdParam(ctx.params.id);
    await deps.service.deleteAttachment(ctx.actor, id);
    return jsonSuccess({ id, deleted: true }, undefined, ctx.requestId);
  });
}
