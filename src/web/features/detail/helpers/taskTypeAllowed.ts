/**
 * Whether this item's type may be set to `task`.
 *
 * A Task must have a parent (`src/app/workboard.ts` rejects one without), so a
 * top-level item cannot offer the option. Stated once here because both the
 * type control and the hierarchy controls depend on the same rule.
 */
export function taskTypeAllowed(parentId: number | null): boolean {
  return parentId !== null;
}
