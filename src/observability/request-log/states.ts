import type { RequestLogContext, RequestState } from "../request-log";

export const states = new WeakMap<RequestLogContext, RequestState>();
