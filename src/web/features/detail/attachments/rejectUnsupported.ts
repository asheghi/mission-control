import { maxBytesForFile } from "./maxBytesForFile";
import { formatBytes } from "./formatBytes";

/** Split a selection into what this build can send and what it cannot. */
export function rejectUnsupported(files: readonly File[]): { accepted: File[]; rejected: string[] } {
  const accepted: File[] = [];
  const rejected: string[] = [];
  for (const file of files) {
    const max = maxBytesForFile(file);
    if (max === null) {
      rejected.push(`${file.name || "A file"} is not an accepted image or video (png, jpeg, webp, gif, mp4, webm).`);
      continue;
    }
    if (file.size === 0) {
      rejected.push(`${file.name || "A file"} is empty.`);
      continue;
    }
    if (file.size > max) {
      rejected.push(`${file.name || "A file"} is larger than ${formatBytes(max)}.`);
      continue;
    }
    accepted.push(file);
  }
  return { accepted, rejected };
}
