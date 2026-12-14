import type { Actor } from "../domain/types";
import { resolveLocalActor } from "../app/local-actor";
import type { WorkboardService } from "../app/workboard";
import type { ParsedArgs } from "../cli";
import { value } from "./value";

export function resolveActor(service: WorkboardService, args: ParsedArgs): Actor {
  const name = value(args, "as") ?? process.env.WORKBOARD_USER ?? "local";
  return resolveLocalActor(service, name);
}
