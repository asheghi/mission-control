import type { BacklogItem } from "../types";
import { backlogPageFromResponse } from "./backlogPageFromResponse";

export function backlogItemsFromResponse(value: unknown): readonly BacklogItem[] | null {
  return backlogPageFromResponse(value)?.items ?? null;
}
