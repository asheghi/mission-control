import { ApiError } from "./ApiError";
import { getToken } from "./getToken";
import { parseSseFrame } from "./parseSseFrame";
import type { EventStreamHandle, EventStreamHandlers } from "./types";

/** Split complete `\n\n`-terminated frames off the buffer; returns the rest. */
function drainFrames(buffer: string, handlers: EventStreamHandlers): string {
  let rest = buffer;
  let index = rest.indexOf("\n\n");
  while (index !== -1) {
    const frame = rest.slice(0, index);
    rest = rest.slice(index + 2);
    const event = parseSseFrame(frame);
    if (event.event.startsWith(":") || event.data === "") handlers.onComment?.(event.raw);
    else handlers.onEvent?.(event);
    index = rest.indexOf("\n\n");
  }
  return rest;
}

// Server-Sent Events via fetch-stream (EventSource cannot send the bearer
// header). Returns a controller-shaped object with .close().
//
// onClose fires exactly once whenever the stream stops, including when close()
// aborts it: without that, an aborted read rejects through the `aborted` guard
// below and the caller would never learn that its stream ended.
export function subscribeEvents(handlers: EventStreamHandlers, signal?: AbortSignal): EventStreamHandle {
  const controller = new AbortController();
  // A function, not a property read: the flag flips across `await`s, which
  // control-flow narrowing cannot see.
  const isAborted = (): boolean => controller.signal.aborted;
  // An external signal that was ALREADY aborted never fires "abort" again, so
  // subscribing to it alone would start a stream the caller has already
  // cancelled. Check the initial state, then follow later aborts.
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", () => controller.abort());
  /** Exactly one terminal callback per subscription, whatever the exit path. */
  let finished = false;
  const finish = (error?: unknown): void => {
    if (finished) return;
    finished = true;
    // A deliberate close() still reports a normal end of stream; only an
    // unexpected failure is an error.
    if (error === undefined || isAborted()) handlers.onClose?.();
    else handlers.onError?.(error);
  };
  const run = async (): Promise<void> => {
    try {
      // Aborted before we even started: report the close without a request.
      if (isAborted()) {
        finish();
        return;
      }
      const response = await fetch("/api/events", {
        headers: { Authorization: `Bearer ${getToken()}`, Accept: "text/event-stream" },
        signal: controller.signal,
      });
      if (isAborted()) {
        finish();
        return;
      }
      if (!response.ok || !response.body) throw new ApiError("HTTP_ERROR", "event stream failed", response.status);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let pending = reader.read();
      pending.catch(() => undefined);
      for (;;) {
        const result = await pending;
        if (result.done) break;
        pending = reader.read();
        pending.catch(() => undefined);
        buffer = drainFrames(buffer + decoder.decode(result.value, { stream: true }), handlers);
      }
      finish();
    } catch (error) {
      finish(error);
    }
  };
  void run();
  return { close: () => controller.abort() };
}
