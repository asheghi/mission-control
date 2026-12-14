import type { SeedItem } from "../seed-data";
import { SEED_CHORE_ITEMS } from "./SEED_CHORE_ITEMS";
import { SEED_FEATURE_ITEMS } from "./SEED_FEATURE_ITEMS";
import { SEED_STANDALONE_ITEMS } from "./SEED_STANDALONE_ITEMS";

export const SEED_ITEMS: readonly SeedItem[] = [...SEED_FEATURE_ITEMS, ...SEED_STANDALONE_ITEMS, ...SEED_CHORE_ITEMS];
