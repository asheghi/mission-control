import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(import.meta.dir, "..", "..", "fixtures", "media");

/** Real media bytes (and one hostile SVG) shared by the attachment suites. */
export const media = {
  PNG: readFileSync(join(dir, "probe.png")),
  JPEG: readFileSync(join(dir, "probe.jpg")),
  MP4: readFileSync(join(dir, "probe.mp4")),
  WEBM: readFileSync(join(dir, "probe.webm")),
  SVG: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
} as const;
