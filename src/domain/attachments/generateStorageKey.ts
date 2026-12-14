/**
 * Storage keys are random and row-owned (`attachments/<shard>/<id>`), never
 * content-addressed and never derived from a filename. A row-owned key keeps
 * deletion ownership unambiguous: no reference counting, and removing one
 * attachment can never remove bytes another row still points at.
 */
export function generateStorageKey(attachmentToken = crypto.randomUUID()): string {
  const compact = attachmentToken.replace(/-/g, "").toLowerCase();
  const shard = compact.slice(0, 2).padEnd(2, "0");
  return `attachments/${shard}/${compact}`;
}
