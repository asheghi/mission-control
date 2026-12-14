import { SEED_ITEMS } from "../../../src/dev/seed-data/SEED_ITEMS";
import type { SeedItem } from "../../../src/dev/seed-data";

export function datasetCount(items: readonly SeedItem[] = SEED_ITEMS): number {
  return items.reduce((total, item) => total + 1 + datasetCount(item.children ?? []), 0);
}
