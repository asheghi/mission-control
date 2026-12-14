// View registry (kept dependency-free so views can register themselves
// without import cycles).
//
// The registry holds component definitions only: the imperative `mount` path,
// and the DOM/lifecycle bridge that used to service it, were removed with the
// last legacy view module. Lookups go through a null-prototype record, so a
// hash-router lookup can never resolve an inherited `Object.prototype` key as
// a view name.
import type { ComponentViewDefinition } from "../shell/types";

/** Registered views, keyed by route name. Null prototype on purpose. */
const registry: unknown = Object.create(null);
export const views = registry as Record<string, ComponentViewDefinition>;
