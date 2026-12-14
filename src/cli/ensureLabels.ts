import type { Actor } from "../domain/types";
import type { WorkboardService } from "../app/workboard";
import { LABEL_PALETTE } from "./LABEL_PALETTE";

export function ensureLabels(service: WorkboardService, actor: Actor, raw: string): string[] {
  const names = raw
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  const existing = new Set(service.listLabels(actor).map((label) => label.name.toLowerCase()));
  for (const name of names) {
    if (!existing.has(name.toLowerCase())) {
      const color = LABEL_PALETTE[name.length % LABEL_PALETTE.length] ?? "#6B7280";
      service.createLabel(actor, { name, color });
    }
  }
  return names;
}
