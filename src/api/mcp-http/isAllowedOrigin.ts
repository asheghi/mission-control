const LOOPBACK_ORIGIN_PATTERN = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;

/** Browsers and same-origin UIs on loopback are allowed; everything else with an Origin is refused. */
export function isAllowedOrigin(origin: string): boolean {
  return LOOPBACK_ORIGIN_PATTERN.test(origin);
}
