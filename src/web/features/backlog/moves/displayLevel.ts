import { MAX_ROW_LEVEL } from "./MAX_ROW_LEVEL";

/** Level a row is drawn at, capped so deep trees cannot run off the screen. */
export function displayLevel(level: number): number {
  return Math.min(Math.max(level, 1), MAX_ROW_LEVEL);
}
