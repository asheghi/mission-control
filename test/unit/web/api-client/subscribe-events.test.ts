// Unit tests for the browser API client's event-stream contract.
//
// The live feed only reconnects if it is told the stream ended, so the exact
// callback sequence matters: an aborted (closed) stream must still report a
// normal close, while a genuine failure must report an error the app can
// classify. The client reads localStorage, so a minimal stub stands in.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError } from "../../../../src/web/api/ApiError";
import { getToken } from "../../../../src/web/api/getToken";
import { setToken } from "../../../../src/web/api/setToken";
import { subscribeEvents } from "../../../../src/web/api/subscribeEvents";
import { installStorageStub } from "../../../helpers/web/installStorageStub";
import { removeGlobals } from "../../../helpers/web/removeGlobals";

// --- stubs -------------------------------------------------------------------

beforeEach(() => {
  installStorageStub();
  setToken("wb_test_token");
});

const realFetch = globalThis.fetch;
afterEach(() => {
  removeGlobals("localStorage", "sessionStorage");
  Object.assign(globalThis, { fetch: realFetch });
});

/** A response whose body stays open until the test ends it. */
function openStream() {
  let closeBody: () => void = () => {};
  let abortBody: (error: unknown) => void = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      closeBody = () => controller.close();
      abortBody = (error) => controller.error(error);
    },
  });
  return { response: new Response(body, { status: 200 }), closeBody: () => closeBody(), abortBody: (e: unknown) => abortBody(e) };
}

type FetchHandler = (input: string, init?: RequestInit) => Response | Promise<Response>;

function stubFetch(handler: FetchHandler) {
  const calls: { url: string; headers: Record<string, string>; signal: AbortSignal | null }[] = [];
  const fetchStub = (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push({
      url,
      headers: (init?.headers ?? {}) as Record<string, string>,
      signal: (init?.signal as AbortSignal | undefined) ?? null,
    });
    return Promise.resolve(handler(url, init));
  };
  Object.assign(globalThis, { fetch: fetchStub });
  return calls;
}

function tick(times = 6): Promise<void> {
  let chain = Promise.resolve();
  for (let i = 0; i < times; i += 1) chain = chain.then(() => new Promise<void>((resolve) => setTimeout(resolve, 1)));
  return chain;
}

// --- tests -------------------------------------------------------------------

describe("subscribeEvents", () => {
  test("exposes the documented client surface", () => {
    expect(typeof subscribeEvents).toBe("function");
    expect(typeof setToken).toBe("function");
    expect(typeof getToken).toBe("function");
    expect(typeof ApiError).toBe("function");
  });

  test("sends the bearer token and reads event frames", async () => {
    const encoder = new TextEncoder();
    const calls = stubFetch(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode('event: item.updated\ndata: {"id":4}\n\n'));
              controller.enqueue(encoder.encode(": heartbeat\n\n"));
              controller.close();
            },
          }),
          { status: 200 },
        ),
    );

    const events: string[] = [];
    const comments: string[] = [];
    let closed = 0;
    subscribeEvents({
      onEvent: (event) => events.push(event.event),
      onComment: (raw) => comments.push(raw),
      onClose: () => {
        closed += 1;
      },
    });
    await tick();

    expect(calls[0]?.url).toBe("/api/events");
    expect(calls[0]?.headers.Authorization).toBe("Bearer wb_test_token");
    expect(calls[0]?.headers.Accept).toBe("text/event-stream");
    expect(events).toEqual(["item.updated"]);
    expect(comments).toEqual([": heartbeat"]);
    expect(closed).toBe(1); // the server ended the stream normally
  });

  test("close() reports a normal end of stream, so the caller can react", async () => {
    const stream = openStream();
    stubFetch(() => stream.response);

    let closed = 0;
    const errors: unknown[] = [];
    const handle = subscribeEvents({
      onClose: () => {
        closed += 1;
      },
      onError: (error) => errors.push(error),
    });
    await tick();

    handle.close();
    stream.abortBody(new DOMException("The operation was aborted.", "AbortError"));
    await tick();

    // Regression: an aborted read used to reject into the `aborted` guard and
    // notify nobody, leaving the app blind to its own dead stream.
    expect(closed).toBe(1);
    expect(errors).toEqual([]);
  });

  test("a transport failure reports the error instead of a close", async () => {
    const stream = openStream();
    stubFetch(() => stream.response);

    let closed = 0;
    const errors: unknown[] = [];
    subscribeEvents({
      onClose: () => {
        closed += 1;
      },
      onError: (error) => errors.push(error),
    });
    await tick();

    stream.abortBody(new TypeError("network error"));
    await tick();

    expect(closed).toBe(0);
    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe("network error");
  });

  test("a rejected fetch reports an error", async () => {
    stubFetch(() => {
      throw new TypeError("Failed to fetch");
    });

    const errors: unknown[] = [];
    subscribeEvents({ onError: (error) => errors.push(error) });
    await tick();

    expect(errors).toHaveLength(1);
  });

  test("a non-OK stream response reports an ApiError carrying the status", async () => {
    stubFetch(() => new Response("nope", { status: 401 }));

    let closed = 0;
    const errors: unknown[] = [];
    subscribeEvents({
      onClose: () => {
        closed += 1;
      },
      onError: (error) => errors.push(error),
    });
    await tick();

    expect(closed).toBe(0);
    expect(errors).toHaveLength(1);
    const error = errors[0] as { status?: number; name?: string };
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(401); // the app treats this as terminal
  });

  test("missing handlers never throw", async () => {
    stubFetch(() => new Response("nope", { status: 500 }));
    expect(() => subscribeEvents({})).not.toThrow();
    await tick();
  });

  test("an external AbortSignal closes the stream", async () => {
    const stream = openStream();
    stubFetch((_input, init) => {
      init?.signal?.addEventListener("abort", () => stream.abortBody(new DOMException("aborted", "AbortError")));
      return stream.response;
    });

    const controller = new AbortController();
    let closed = 0;
    subscribeEvents({ onClose: () => (closed += 1) }, controller.signal);
    await tick();

    controller.abort();
    await tick();
    expect(closed).toBe(1);
  });

  // Regression: an already-aborted signal never fires "abort" again, so
  // subscribing to it merely registered a listener that could never run — the
  // stream started anyway and the caller's cancellation was silently ignored.
  test("an already-aborted external signal never starts the stream", async () => {
    const calls = stubFetch(() => new Response("should not be requested", { status: 200 }));

    const controller = new AbortController();
    controller.abort(); // aborted BEFORE subscribeEvents is called

    let closed = 0;
    const errors: unknown[] = [];
    subscribeEvents(
      {
        onClose: () => {
          closed += 1;
        },
        onError: (error) => errors.push(error),
      },
      controller.signal,
    );
    await tick();

    expect(calls).toEqual([]); // no request was made at all
    expect(errors).toEqual([]);
    // The caller is still told its subscription ended, exactly once, so the
    // app can distinguish "cancelled" from "never reported anything".
    expect(closed).toBe(1);
  });

  test("close() on an already-aborted subscription is reported once, not twice", async () => {
    stubFetch(() => new Response("unused", { status: 200 }));

    const controller = new AbortController();
    controller.abort();

    let closed = 0;
    const handle = subscribeEvents({ onClose: () => (closed += 1) }, controller.signal);
    await tick();
    expect(closed).toBe(1);

    handle.close(); // aborting again must not emit a second terminal callback
    await tick();
    expect(closed).toBe(1);
  });

  test("a normal stream still reports exactly one close", async () => {
    const encoder = new TextEncoder();
    stubFetch(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode('event: item.updated\ndata: {"id":1}\n\n'));
              controller.close();
            },
          }),
          { status: 200 },
        ),
    );

    let closed = 0;
    let errors = 0;
    subscribeEvents({
      onClose: () => {
        closed += 1;
      },
      onError: () => {
        errors += 1;
      },
    });
    await tick();

    expect(closed).toBe(1); // the new `finished` guard must not double-report
    expect(errors).toBe(0);
  });
});

// --- development auto-login fragment ----------------------------------------

// A `#token=...` link is how `bun run dev:board` signs a developer in. The
// parsing is load-bearing: the token ends at the NEXT "#", and getting that
// wrong stores a token the server rejects while also losing the route the link
// asked for — a silent sign-in failure with no visible cause.
