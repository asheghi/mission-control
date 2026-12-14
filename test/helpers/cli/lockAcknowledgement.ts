import type { LockChild } from "./spawnLockHolder";

export async function lockAcknowledgement(child: LockChild): Promise<{ result: number | null; pid: number }> {
  const reader = child.stdout.getReader();
  let text = "";
  try {
    while (!text.includes("\n")) {
      const chunk = await reader.read();
      if (chunk.done) throw new Error(`child exited before acknowledgement: ${await new Response(child.stderr).text()}`);
      text += new TextDecoder().decode(chunk.value);
    }
    return JSON.parse(text.trim()) as { result: number | null; pid: number };
  } finally { reader.releaseLock(); }
}
