import { SEED_ITEMS } from "../../../src/dev/seed-data/SEED_ITEMS";
import type { SeedItem } from "../../../src/dev/seed-data";

/** Every dataset key, in the order a walk of the tree encounters them. */
export function datasetKeys(items: readonly SeedItem[] = SEED_ITEMS, parent: string | null = null): { key: string; parent: string | null }[] {
  return items.flatMap((item) => [{ key: item.key, parent }, ...datasetKeys(item.children ?? [], item.key)]);
}
