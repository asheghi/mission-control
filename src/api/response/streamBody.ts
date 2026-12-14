import type { StreamedUpload } from "../../app/attachment-support/types";
import { PayloadTooLargeError } from "../../domain/errors/PayloadTooLargeError";
import { ValidationError } from "../../domain/errors/ValidationError";

/** One read-ahead result, or the terminal/error marker for it. */
interface PendingChunk {
  readonly value?: Uint8Array;
  readonly done?: true;
  readonly error?: unknown;
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function joinPrefix(chunks: readonly Uint8Array[], length: number): Uint8Array {
  const out = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Streams a request body to a consumer with a hard byte cap, without ever
 * buffering the whole body.
 *
 * `readBodyText` deliberately accumulates (it must, to produce a string); a
 * video upload cannot. This hands the caller a stream it forwards to storage
 * while watching the running total, so the cap is enforced by cancelling
 * mid-flight: an oversized or lying `content-length` costs a bounded number of
 * bytes rather than a full buffer.
 *
 * The prefix resolution is the sequencing point that makes the upload safe:
 * the caller awaits `prefix`, decides whether the declared media type is
 * believable, and only then lets storage consume `body`.
 */
export function streamBody(
  request: Request,
  maxBytes: number,
  prefixBytes: number,
): StreamedUpload {
  const declaredHeader = request.headers.get("content-length");
  const declared = Number(declaredHeader ?? "");
  if (declaredHeader !== null && Number.isFinite(declared) && declared > maxBytes) {
    throw new PayloadTooLargeError();
  }
  const source = request.body;
  if (source === null) {
    throw new ValidationError("A request body is required.");
  }

  const prefixChunks: Uint8Array[] = [];
  let prefixLength = 0;
  let prefixSettled = false;
  const prefixResult = deferred<Uint8Array>();
  // The caller may reject the upload (a lying content-type) without ever
  // consuming the body; that rejection must not surface as an unhandled one.
  prefixResult.promise.catch(() => {});

  let total = 0;
  let settled = false;
  const finishedResult = deferred<undefined>();
  finishedResult.promise.catch(() => {});

  // One read path, no concurrency. `prime` and the body's `pull` both need bytes
  // from the same reader, and two overlapping `read()` calls on one reader lose
  // chunks between them. Rather than coordinate two readers with flags and
  // waiters — which produced a subtle race three times over — every read goes
  // through this single async function, whose result is consumed in turn.
  const reader = source.getReader();
  let readDone = false;

  /** Read the next chunk, or record exhaustion/failure. Never called twice at once. */
  const nextChunk = async (): Promise<PendingChunk> => {
    if (readDone) return { done: true };
    try {
      const { done, value } = await reader.read();
      if (done) {
        readDone = true;
        return { done: true };
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("payload too large").catch(() => {});
        readDone = true;
        return { error: new PayloadTooLargeError() };
      }
      return { value };
    } catch (error) {
      readDone = true;
      return { error };
    }
  };

  // Chunks read while filling the prefix, handed to the body in order.
  const pending: PendingChunk[] = [];

  /**
   * Read ahead until enough leading bytes exist to sniff, before anyone
   * consumes `body`.
   *
   * This is what makes the prefix usable: the caller must validate the media
   * type before storing anything, but a stream only produces bytes when pulled.
   * Waiting for a consumer to fill the prefix would deadlock, and reading in
   * parallel with that consumer loses data. So this loop reads, buffers into
   * `pending`, and stops the moment the prefix is settled; the body then
   * delivers what was buffered before reading more.
   */
  const prime = (async () => {
    try {
      while (!prefixSettled) {
        const chunk = await nextChunk();
        pending.push(chunk);
        if (chunk.error !== undefined) {
          prefixSettled = true;
          prefixResult.reject(chunk.error);
          return;
        }
        if (chunk.done === true) {
          prefixSettled = true;
          prefixResult.resolve(joinPrefix(prefixChunks, prefixLength));
          return;
        }
        const value = chunk.value as Uint8Array;
        const take = Math.min(prefixBytes - prefixLength, value.byteLength);
        if (take > 0) {
          prefixChunks.push(value.subarray(0, take));
          prefixLength += take;
        }
        if (prefixLength >= prefixBytes) {
          prefixSettled = true;
          prefixResult.resolve(joinPrefix(prefixChunks, prefixLength));
        }
      }
    } catch (error) {
      prefixSettled = true;
      prefixResult.reject(error);
    }
  })();

  function settleFinished(error?: unknown): void {
    if (settled) return;
    settled = true;
    if (error === undefined) finishedResult.resolve(undefined);
    else finishedResult.reject(error);
  }

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        // Wait for priming to finish first. Pulling while `prime` is mid-read
        // would call `nextChunk` concurrently with it, which is exactly the
        // overlap this design removes.
        await prime;
        const next = pending.shift() ?? (await nextChunk());
        if (next.done === true) {
          controller.close();
          settleFinished();
          return;
        }
        if (next.error !== undefined) {
          controller.error(next.error);
          settleFinished(next.error);
          return;
        }
        controller.enqueue(next.value);
      } catch (error) {
        controller.error(error);
        settleFinished(error);
      }
    },
    async cancel(reason) {
      await reader.cancel(reason).catch(() => {});
      settleFinished(new Error("upload cancelled"));
    },
  });

  return {
    body,
    prefix: prefixResult.promise,
    finished: finishedResult.promise,
    declaredBytes: Number.isFinite(declared) && declaredHeader !== null ? declared : null,
  };
}
