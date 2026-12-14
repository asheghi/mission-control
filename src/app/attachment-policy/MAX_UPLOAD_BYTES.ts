// Transport-facing upload policy.
//
// The accepted media types and per-kind caps live in `domain/attachments`; this
// folder is the one place that turns them into the numbers a transport needs, so
// REST, MCP, and the web UI cannot disagree about what is allowed.
import { ATTACHMENT_MAX_BYTES } from "../../domain/attachments/ATTACHMENT_MAX_BYTES";

/**
 * Hard ceiling for any single upload, applied while streaming.
 *
 * This is the largest per-kind cap, not a replacement for it: the request is
 * bounded first at this size (so an unknown type cannot stream forever), and the
 * service then enforces the tighter per-kind cap once the type is known.
 */
export const MAX_UPLOAD_BYTES = Math.max(...Object.values(ATTACHMENT_MAX_BYTES));
