import { readFileSync } from "node:fs";

// Compatibility with the previous bare-PID format. Do not overwrite an older
// live server's marker. Dead or malformed legacy markers are upgraded in place.
// Stop old-version servers before upgrading; old clients cannot read JSON locks.
export function legacyHolder(path: string): number | null {
  let raw: string;
  try { raw = readFileSync(path, "utf8").trim(); } catch { return null; }
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const pid = Number(raw);
  if (!Number.isSafeInteger(pid)) return null;
  try {
    process.kill(pid, 0);
    return pid;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ESRCH" ? null : pid;
  }
}
