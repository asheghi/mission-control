import type { ComponentChildren } from "preact";
import type { DetailState } from "../types";

/**
 * The view's single polite live region. Every status message is announced here
 * and nowhere else: `detail.announcement` carries the latest one, and the
 * loading/refreshing text is derived, so two regions can never interleave and
 * read the same update twice.
 */
export function DetailStatus({ detail, children }: { detail: DetailState; children?: ComponentChildren }) {
  const message = detail.loading ? "Loading item…" : detail.refreshing ? "Refreshing item…" : detail.announcement || children;
  return <div class="detail-live" role="status" aria-live="polite" aria-atomic="true">{message}</div>;
}
