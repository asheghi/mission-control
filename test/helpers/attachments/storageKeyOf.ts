import type { ServiceFixture } from "./withAttachmentService";

/** The storage key behind an attachment row; the API deliberately never exposes it. */
export function storageKeyOf(fixture: ServiceFixture, attachmentId: number): string {
  const row = fixture.db.query<{ k: string }, [number]>("SELECT storage_key AS k FROM attachments WHERE id = ?").get(attachmentId);
  return row?.k ?? "";
}
