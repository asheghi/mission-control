import type { CreateItemDefaults } from "./createItemDefaults";
import { createItemRequests } from "./createItemRequests";

export function openCreateItem(defaults: CreateItemDefaults = {}): void {
  createItemRequests.emit(defaults);
}
