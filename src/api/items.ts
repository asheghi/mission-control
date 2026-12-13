import { NotFoundError } from "../domain/errors";
import type { WorkboardService } from "../app/workboard";
import { resolveItemQuery } from "../app/item-query";
import type { RawItemQuery } from "../app/item-query";
import { jsonSuccess, readJsonBody } from "./response";
import type { HttpRouter } from "./router";

export interface ItemRouteDeps {
  readonly service: WorkboardService;
  readonly maxBodyBytes: number;
}

export function registerItemRoutes(router: HttpRouter, deps: ItemRouteDeps): void {
  router.add("GET", "/api/items", (ctx) => {
    const status = single(ctx.url, "status");
    const type = single(ctx.url, "type");
    const assignee = single(ctx.url, "assignee");
    const label = single(ctx.url, "label");
    const q = single(ctx.url, "q");
    const dueBefore = single(ctx.url, "dueBefore");
    const limit = single(ctx.url, "limit");
    const cursor = single(ctx.url, "cursor");
    const raw: RawItemQuery = {
      ...(status !== undefined ? { status } : {}),
      ...(type !== undefined ? { type } : {}),
      ...(assignee !== undefined ? { assignee } : {}),
      ...(label !== undefined ? { label } : {}),
      ...(q !== undefined ? { q } : {}),
      ...(dueBefore !== undefined ? { dueBefore } : {}),
      ...(limit !== undefined ? { limit: Number(limit) } : {}),
      ...(cursor !== undefined ? { cursor } : {}),
    };

    const { filter, emptyResult } = resolveItemQuery(deps.service, ctx.actor, raw);
    if (emptyResult) {
      // Unknown assignee name is a filter, not an error: no matches.
      return jsonSuccess([], { nextCursor: null }, ctx.requestId);
    }
    const result = deps.service.listItems(ctx.actor, filter);
    return jsonSuccess(result.items, { nextCursor: result.nextCursor }, ctx.requestId);
  });

  router.add("GET", "/api/backlog", (ctx) => {
    return jsonSuccess(deps.service.listBacklog(ctx.actor), undefined, ctx.requestId);
  });

  router.add("POST", "/api/items", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const detail = deps.service.createItem(ctx.actor, input);
    return jsonSuccess(detail, undefined, ctx.requestId, 201);
  });

  // One atomic patch over many items. Registered before the `:id` routes for
  // readability only: the router matches on method too, and no POST shares
  // this shape.
  router.add("POST", "/api/items/bulk", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    return jsonSuccess(deps.service.bulkUpdateItems(ctx.actor, input), undefined, ctx.requestId);
  });

  router.add("GET", "/api/insights", (ctx) => {
    const today = single(ctx.url, "today");
    return jsonSuccess(
      deps.service.insights(ctx.actor, today !== undefined ? { today } : {}),
      undefined,
      ctx.requestId,
    );
  });

  router.add("GET", "/api/items/:id", (ctx) => {
    const detail = deps.service.getItem(ctx.actor, parseIdParam(ctx.params.id));
    return jsonSuccess(detail, undefined, ctx.requestId);
  });

  router.add("PATCH", "/api/items/:id", async (ctx) => {
    const patch = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const result = deps.service.updateItem(ctx.actor, parseIdParam(ctx.params.id), patch);
    return jsonSuccess(result, undefined, ctx.requestId);
  });

  router.add("DELETE", "/api/items/:id", (ctx) => {
    const id = parseIdParam(ctx.params.id);
    deps.service.deleteItem(ctx.actor, id);
    return jsonSuccess({ id, deleted: true }, undefined, ctx.requestId);
  });

  router.add("POST", "/api/items/:id/relationships", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    return jsonSuccess(
      deps.service.createRelationship(ctx.actor, parseIdParam(ctx.params.id), input),
      undefined,
      ctx.requestId,
      201,
    );
  });

  router.add("DELETE", "/api/items/:id/relationships/:relationshipId", (ctx) => {
    return jsonSuccess(
      deps.service.deleteRelationship(ctx.actor, parseIdParam(ctx.params.id), {
        relationshipId: parseIdParam(ctx.params.relationshipId),
      }),
      undefined,
      ctx.requestId,
    );
  });

  router.add("POST", "/api/items/:id/reorder", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    return jsonSuccess(
      deps.service.reorderItem(ctx.actor, parseIdParam(ctx.params.id), input),
      undefined,
      ctx.requestId,
    );
  });

  router.add("POST", "/api/items/:id/comments", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const result = deps.service.addComment(ctx.actor, parseIdParam(ctx.params.id), input);
    return jsonSuccess(result, undefined, ctx.requestId, 201);
  });

  router.add("PATCH", "/api/comments/:id", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const comment = deps.service.updateComment(ctx.actor, parseCommentIdParam(ctx.params.id), input);
    return jsonSuccess(comment, undefined, ctx.requestId);
  });

  router.add("DELETE", "/api/comments/:id", (ctx) => {
    const id = parseCommentIdParam(ctx.params.id);
    deps.service.deleteComment(ctx.actor, id);
    return jsonSuccess({ id, deleted: true }, undefined, ctx.requestId);
  });

  router.add("GET", "/api/me/work", (ctx) => {
    const filter: Record<string, unknown> = {};
    const status = single(ctx.url, "status");
    if (status !== undefined) filter.status = status;
    const limit = single(ctx.url, "limit");
    if (limit !== undefined) filter.limit = Number(limit);
    const cursor = single(ctx.url, "cursor");
    if (cursor !== undefined) filter.cursor = cursor;

    const result = deps.service.myWork(ctx.actor, filter);
    return jsonSuccess(result.items, { nextCursor: result.nextCursor }, ctx.requestId);
  });
}

function single(url: URL, key: string): string | undefined {
  return url.searchParams.get(key) ?? undefined;
}

export function parseIdParam(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new NotFoundError("item", raw ?? "");
  }
  return id;
}

function parseCommentIdParam(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new NotFoundError("comment", raw ?? "");
  }
  return id;
}
