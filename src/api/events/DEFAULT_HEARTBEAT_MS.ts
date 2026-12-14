/**
 * A heartbeat only helps while it is shorter than the runtime's idle timeout,
 * because the timeout closes the stream before the first heartbeat otherwise.
 * Bun's default idle timeout is 10s, so a 15s heartbeat was too slow to ever
 * fire: every idle subscription was torn down at ~12s, which surfaced in the
 * browser as `net::ERR_INCOMPLETE_CHUNKED_ENCODING` and a "reconnecting"
 * flicker. Keep this comfortably below that default as well as asking the
 * runtime to exempt the response outright.
 */
export const DEFAULT_HEARTBEAT_MS = 5_000;
