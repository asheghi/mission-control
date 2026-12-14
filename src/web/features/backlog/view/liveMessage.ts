import type { BacklogState } from "../types";

/** What the live region announces: a refusal, then loading, errors, notices, and the plain status. */
export function liveMessage(backlog: BacklogState): string {
  // A refusal is announced through the same live region as a success, so the
  // user hears the outcome of every move from one place.
  return backlog.moveAttempt !== null
    ? backlog.moveAttempt.message
    : backlog.loading
      ? "Loading backlog…"
      : backlog.error !== ""
        ? backlog.error
        : backlog.addNotice !== ""
          ? backlog.addNotice
          : backlog.status !== "" ? backlog.status : `${backlog.items.length} backlog items loaded`;
}
