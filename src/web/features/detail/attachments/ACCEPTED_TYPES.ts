import { ATTACHMENT_ACCEPT } from "./ATTACHMENT_ACCEPT";

/** The server's allowlist, mirrored so a doomed upload is refused instantly. */
export const ACCEPTED_TYPES = new Set(ATTACHMENT_ACCEPT.split(","));
