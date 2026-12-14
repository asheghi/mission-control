// Accepted attachment media, and the checks that a claimed type is believable.
//
// The accepted set is a closed allowlist rather than "anything": these files are
// served back from the application's own origin, and formats that can execute
// in a browser context are not worth the risk here. SVG is the notable refusal —
// it is an image by intent and a script host by capability.
//
// A client's Content-Type is a claim, never evidence, so `sniffMediaType`
// inspects leading bytes and the caller rejects a mismatch instead of trusting
// or silently rewriting the header.

export const ATTACHMENT_MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm"] as const;
