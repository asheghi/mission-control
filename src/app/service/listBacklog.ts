import type { Actor } from "../../domain/types";
import { listBacklogItems } from "../../db/repositories/items/listBacklogItems";
import type { ItemDto } from "../dto/types";
import { toItemDtos } from "./toItemDtos";
import type { ServiceContext } from "./types";

/**
 * Every unfinished item in backlog order. Deliberately unpaginated and
 * uncapped: backlog order is positional, so a page limit would silently drop
 * siblings and a cursor would break as soon as positions changed.
 */
export function listBacklog(ctx: ServiceContext, _actor: Actor): readonly ItemDto[] {
  return toItemDtos(ctx.db, listBacklogItems(ctx.db));
}
