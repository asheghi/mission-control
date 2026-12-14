import type { LockChild } from "./spawnLockHolder";

const stopped = new WeakMap<LockChild, Promise<void>>();

export function stopLockChild(child: LockChild): Promise<void> {
  const previous = stopped.get(child);
  if (previous !== undefined) return previous;
  const stopping = (async () => {
    child.kill("SIGKILL");
    await child.exited;
    await new Response(child.stderr).text();
  })();
  stopped.set(child, stopping);
  return stopping;
}
