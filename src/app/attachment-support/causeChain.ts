/** An error and everything it wraps, outermost first, bounded against cycles. */
export function* causeChain(error: unknown): Generator<unknown, void> {
  const seen = new Set<unknown>();
  let current: unknown = error;
  for (let depth = 0; depth < 8 && current !== undefined && current !== null; depth += 1) {
    if (seen.has(current)) return;
    seen.add(current);
    yield current;
    current = (current as { cause?: unknown }).cause;
  }
}
