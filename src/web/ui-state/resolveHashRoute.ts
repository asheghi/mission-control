import { routeFromHash } from "./routeFromHash";
import type { HashRoute, ViewEntry, ViewMap } from "./types";

/**
 * The view to mount for `hash`: a prototype key from `views` is never treated
 * as a view name, and an unknown view falls back to the backlog (or the first
 * registered view).
 */
export function resolveHashRoute<V extends ViewEntry>(views: ViewMap<V> | null | undefined, hash: unknown): HashRoute<V> {
  const { name, id } = routeFromHash(hash);
  const registry: ViewMap<V> = views ?? {};
  const detail = Object.hasOwn(registry, "detail") ? registry["detail"] : undefined;
  if (name === "item" && id !== null && detail) {
    return { name: "item", view: detail, params: { id } };
  }
  // Object.hasOwn: "constructor" / "toString" must not resolve as view names.
  if (name !== null && Object.hasOwn(registry, name)) {
    return { name, view: registry[name], params: {} };
  }
  const fallbackName = Object.hasOwn(registry, "backlog") ? "backlog" : (Object.keys(registry)[0] ?? null);
  return { name: fallbackName, view: fallbackName === null ? undefined : registry[fallbackName], params: {} };
}
