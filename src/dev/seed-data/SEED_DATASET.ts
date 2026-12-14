import type { SeedDataset } from "../seed-data";
import { SEED_ITEMS } from "./SEED_ITEMS";
import { SEED_LABELS } from "./SEED_LABELS";
import { SEED_PARTICIPANTS } from "./SEED_PARTICIPANTS";
import { SEED_RELATIONSHIPS } from "./SEED_RELATIONSHIPS";

export const SEED_DATASET: SeedDataset = {
  participants: SEED_PARTICIPANTS,
  labels: SEED_LABELS,
  items: SEED_ITEMS,
  relationships: SEED_RELATIONSHIPS,
};
