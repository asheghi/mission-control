import { existsSync } from "node:fs";

/** Candidate binaries, in preference order. `WORKBOARD_CHROME` overrides all. */
const CHROMIUM_CANDIDATES = [
  process.env["WORKBOARD_CHROME"],
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/snap/bin/chromium",
] as const;

/** The browser to drive, or null when this machine has none. */
export function findChromium(): string | null {
  for (const candidate of CHROMIUM_CANDIDATES) {
    if (candidate !== undefined && candidate !== "" && existsSync(candidate)) return candidate;
  }
  return null;
}
