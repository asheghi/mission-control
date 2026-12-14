/** Route template shared by REST and by the UI's preview renderer. */
export function attachmentContentPath(id: number): string {
  return `/api/attachments/${id}/content`;
}
