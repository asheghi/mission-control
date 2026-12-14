import { isRecord } from "../api/isRecord";
import { routeFromHash } from "./routeFromHash";
import type { NavState } from "./types";

/**
 * Per-navigation state for `nav` links: which one is the current page and, for
 * every entry, whether it should render as active / `aria-current="page"`.
 *
 * A filtered list route (`#/list?status=doing`) must keep List marked active —
 * comparing a raw href against the raw hash compares "#/list" to
 * "#/list?status=doing" and silently highlights nothing at all. Routes are
 * resolved by view *name* (the query is view state, never part of the name),
 * with the href path as the fallback for registrations without a matching name.
 *
 * Pass the *visible* nav entries. An item route (`#/item/12`) has no nav entry
 * of its own — the detail view is registered hidden — so it highlights the
 * entry that owns it (`ownerOf`, default the board): the user is still "in"
 * that section, and the original shell behaved the same way.
 *
 * Exactly one entry wins when several match, so a stray duplicate registration
 * cannot paint two `aria-current="page"` links.
 */
export function navigationState(entries: unknown, hash: unknown, ownerOf = "board"): NavState {
  const list: readonly unknown[] = Array.isArray(entries) ? entries : [];
  const target = routeFromHash(hash);
  const owners = list.map((entry) => {
    if (!isRecord(entry)) return false;
    const href = typeof entry["href"] === "string" ? entry["href"] : "";
    if (target.name === null) return false;
    // A hidden child route belongs to its owning section.
    if (target.name === "item") return entry["name"] === ownerOf || routeFromHash(href).name === ownerOf;
    if (entry["name"] === target.name) return true;
    return routeFromHash(href).name === target.name;
  });
  const current = owners.indexOf(true);
  return {
    current,
    active: owners.map((owned, index) => owned && index === (current === -1 ? index : current)),
  };
}
