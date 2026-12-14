import { resolveHashRoute } from "./resolveHashRoute";
import { routeFromHash } from "./routeFromHash";
import type { ViewEntry, ViewMap } from "./types";

/**
 * The hash the address bar should be showing for `hash`.
 *
 * A bare URL, or a hash that names no registered view, still *renders* the
 * fallback view — but the URL would then disagree with the page, and no
 * navigation entry would be marked current, because the nav compares entries
 * against the unresolved name ("#/nope" matches nothing). This returns the
 * canonical hash for exactly those cases, so the default view is what the URL
 * says it is. A recognised route is returned untouched, query string included:
 * the query carries view state (list filters), never routing.
 */
export function canonicalHash<V extends ViewEntry>(views: ViewMap<V> | null | undefined, hash: unknown): string {
  const raw = typeof hash === "string" ? hash : "";
  const route = resolveHashRoute(views, raw);
  const { name } = routeFromHash(raw);
  if (raw !== "" && name !== null && name === route.name) return raw;
  const href = route.view?.href;
  return typeof href === "string" && href !== "" ? href : "#/backlog";
}
