import type { StreamedUpload } from "./types";

/**
 * Abandon an upload whose bytes are no longer wanted.
 *
 * A request body that is neither consumed nor cancelled holds its connection
 * open, which turns a refused upload into a hang. Cancelling settles both the
 * transport and the `finished` promise, so the failure surfaces immediately.
 */
export async function cancelUpload(body: StreamedUpload): Promise<void> {
  await body.body.cancel("upload rejected").catch(() => {});
  await body.finished.catch(() => {});
}
