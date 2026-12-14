/**
 * The attachment id an internal content URL points at, or null.
 *
 * Only this board's own attachment route qualifies. Anything else — another
 * origin, a path that merely looks similar, a `javascript:` URL — is not an
 * image reference, so the markdown stays text rather than becoming a fetch the
 * page did not intend.
 */
export function attachmentIdFromUrl(raw: string, baseOrigin?: string): number | null {
  const value = raw.trim();
  const match = /^(?:https?:\/\/[^/]+)?\/api\/attachments\/(\d+)\/content(?:\?.*)?$/.exec(value);
  if (match === null) return null;
  if (/^https?:\/\//i.test(value)) {
    // An absolute URL is accepted only when it names this origin.
    try {
      const base = new URL(baseOrigin ?? location.origin);
      if (new URL(value).origin !== base.origin) return null;
    } catch {
      return null;
    }
  }
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
