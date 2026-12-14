import { ApiError } from "./ApiError";
import { attachmentObjectUrls } from "./attachmentObjectUrls";
import { getToken } from "./getToken";

/**
 * Fetch attachment bytes with the bearer token and return an object URL.
 *
 * An `<img src="/api/attachments/N/content">` would be requested by the browser
 * WITHOUT the Authorization header, because the token lives in localStorage
 * rather than a cookie — the server would (correctly) answer 401. So the bytes
 * are fetched here and handed to the renderer as a blob URL.
 *
 * Every URL handed out is tracked (see `attachmentObjectUrls`) so it can be
 * revoked.
 */
export async function fetchAttachmentObjectUrl(id: number): Promise<string> {
  const token = getToken();
  const response = await fetch(`/api/attachments/${id}/content`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw new ApiError("HTTP_ERROR", `Attachment ${id} could not be loaded.`, response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  attachmentObjectUrls.add(url);
  return url;
}
