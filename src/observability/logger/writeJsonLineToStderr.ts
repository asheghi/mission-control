/** Production sink: one JSON object per stderr line. */
export function writeJsonLineToStderr(line: string): void {
  process.stderr.write(`${line}\n`);
}
