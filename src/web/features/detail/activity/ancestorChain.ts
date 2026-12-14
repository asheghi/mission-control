/** Breadcrumb-ready ancestor chain from the furthest ancestor to the parent. */
export function ancestorChain<T extends { readonly id: number; readonly parentId: number | null }>(
  parent: T | null,
  lookupItem: (id: number) => T | undefined,
  limit = 6,
): readonly T[] {
  const chain: T[] = [];
  const seen = new Set<number>();
  let current: T | undefined = parent ?? undefined;
  while (current !== undefined && !seen.has(current.id) && chain.length < limit) {
    chain.unshift(current);
    seen.add(current.id);
    current = current.parentId === null ? undefined : lookupItem(current.parentId);
  }
  return chain;
}
