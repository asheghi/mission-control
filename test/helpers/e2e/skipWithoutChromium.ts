import { findChromium } from "../browser/findChromium";

/** True (after saying so) when this machine has no Chromium to drive. */
export function skipWithoutChromium(): boolean {
  if (findChromium() !== null) return false;
  console.warn("SKIP: no Chromium binary found; set WORKBOARD_CHROME to run the web UI end-to-end tests");
  return true;
}
