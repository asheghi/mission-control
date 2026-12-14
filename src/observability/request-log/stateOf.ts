import type { RequestLogContext, RequestState } from "../request-log";
import { states } from "./states";

export function stateOf(context: RequestLogContext): RequestState {
  const state = states.get(context);
  if (state === undefined) throw new Error("Unknown request log context.");
  return state;
}
