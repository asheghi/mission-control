import type { WorkboardService } from "../app/workboard";
import { NotFoundError } from "../domain/errors/NotFoundError";
import { jsonSuccess } from "./response/jsonSuccess";
import { readJsonBody } from "./response/readJsonBody";
import type { HttpRouter } from "./router";

export interface LabelRouteDeps {
  readonly service: WorkboardService;
  readonly maxBodyBytes: number;
}

export function registerLabelRoutes(router: HttpRouter, deps: LabelRouteDeps): void {
  router.add("GET", "/api/labels", (ctx) => {
    return jsonSuccess(deps.service.listLabels(ctx.actor), undefined, ctx.requestId);
  });

  router.add("POST", "/api/labels", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const label = deps.service.createLabel(ctx.actor, input);
    return jsonSuccess(label, undefined, ctx.requestId, 201);
  });

  router.add("PATCH", "/api/labels/:id", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    return jsonSuccess(deps.service.updateLabel(ctx.actor, parseLabelId(ctx.params.id), input), undefined, ctx.requestId);
  });

  router.add("DELETE", "/api/labels/:id", (ctx) => {
    const id = parseLabelId(ctx.params.id);
    deps.service.deleteLabel(ctx.actor, id);
    return jsonSuccess({ id, deleted: true }, undefined, ctx.requestId);
  });
}

function parseLabelId(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new NotFoundError("label", raw ?? "");
  return id;
}
