// Server-side limits, mirrored so the client validates before it sends:
// `labelNameSchema` is a trimmed 1-64 character string and both item schemas
// bound the label array at 20 entries (src/domain/validation.ts and
// src/app/workboard.ts). A value that violates either is rejected as a 400.
export const TITLE_MAX_LENGTH = 256;
