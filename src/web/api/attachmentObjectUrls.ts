/**
 * Every blob URL handed out for attachment bytes, so each can be revoked: a
 * blob URL keeps its data alive for the lifetime of the document, and a
 * signed-out page must not still hold decoded screenshots in memory.
 */
export const attachmentObjectUrls = new Set<string>();
