import { ApiError } from "./ApiError";
import { getToken } from "./getToken";
import { isRecord } from "./isRecord";
import { readErrorBody } from "./readErrorBody";
import type { UploadOptions } from "./types";

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Upload one file to a work item.
 *
 * The body is the raw file with the filename in `X-Filename`, matching the REST
 * contract: one file per request, no multipart. `XMLHttpRequest` is used rather
 * than `fetch` because `fetch` upload progress is not reliably reported, and
 * progress is the whole point of a per-file upload in a UI.
 *
 * Resolves with the attachment, or rejects with an ApiError carrying the
 * server's own message so the caller can show a real reason.
 */
export function uploadItemAttachment(itemId: number, file: File, options: UploadOptions = {}): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `/api/items/${itemId}/attachments`);
    const token = getToken();
    if (token) request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    request.setRequestHeader("X-Filename", encodeURIComponent(file.name || "attachment"));
    request.responseType = "text";

    const onAbort = (): void => request.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        reject(new ApiError("ABORTED", "Upload cancelled.", 0));
        return;
      }
      options.signal.addEventListener("abort", onAbort, { once: true });
    }

    const finish = (fn: () => void) => (): void => {
      if (options.signal) options.signal.removeEventListener("abort", onAbort);
      fn();
    };

    request.upload.onprogress = (event) => {
      if (options.onProgress && event.lengthComputable) {
        options.onProgress({ loaded: event.loaded, total: event.total });
      }
    };
    request.onerror = finish(() => reject(new ApiError("NETWORK", "The upload could not reach the server.", 0)));
    request.ontimeout = finish(() => reject(new ApiError("TIMEOUT", "The upload timed out.", 0)));
    request.onabort = finish(() => reject(new ApiError("ABORTED", "Upload cancelled.", 0)));
    request.onload = finish(() => {
      const payload = parseBody(request.responseText);
      if (request.status >= 200 && request.status < 300 && isRecord(payload) && payload["data"]) {
        resolve(payload["data"]);
        return;
      }
      const error = readErrorBody(payload);
      reject(
        new ApiError(
          (typeof error.code === "string" && error.code) || "HTTP_ERROR",
          (typeof error.message === "string" && error.message) || `Upload failed (${request.status}).`,
          request.status,
          error.details,
        ),
      );
    });
    request.send(file);
  });
}
