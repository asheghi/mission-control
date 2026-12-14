import type { HeldLock } from "../serve-lock";

export const held = new Map<string, HeldLock>();
