/**
 * Ceiling on one drain pass, so a board with thousands of stranded keys cannot
 * turn a single request or startup into an unbounded loop.
 */
export const MAX_DRAIN_ATTEMPTS = 10_000;
