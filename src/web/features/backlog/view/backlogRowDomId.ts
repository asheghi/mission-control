/**
 * DOM id of one row. Child rows carry it because they are the regions their
 * parent's disclosure toggle names in `aria-controls`: the rows exist only
 * while the parent is expanded, which is exactly when they exist to be
 * controlled.
 */
export function backlogRowDomId(id: number): string {
  return `backlog-children-${id}`;
}
