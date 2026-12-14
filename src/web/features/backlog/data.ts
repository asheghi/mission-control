import type { BacklogItem } from "./types";

export interface BacklogPage { readonly items: readonly BacklogItem[]; readonly nextCursor: string | null }
