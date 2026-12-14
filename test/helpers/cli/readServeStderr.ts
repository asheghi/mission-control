// Reads the serve process's stderr incrementally until the listening line
// appears, then returns the accumulated text. Reading to EOF would block
// forever because the pipe only closes when the process exits.
export async function readServeStderr(proc: { stderr: ReadableStream<Uint8Array>; kill: (signal: number) => void }): Promise<string> {
  const reader = proc.stderr.getReader();
  const decoder = new TextDecoder();
  let stderr = "";
  let pending = reader.read();
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const result = await Promise.race([
      pending,
      new Promise<"tick">((resolve) => setTimeout(() => resolve("tick"), 100)),
    ]);
    if (result === "tick") continue;
    pending = reader.read();
    if (result.done) break;
    stderr += decoder.decode(result.value, { stream: true });
    if (stderr.includes("listening on http://")) break;
  }
  if (!stderr.includes("listening on http://")) {
    proc.kill(9);
    throw new Error(`serve never reported a port; stderr so far: ${stderr}`);
  }
  return stderr;
}
