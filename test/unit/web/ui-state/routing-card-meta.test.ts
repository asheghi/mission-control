// Hash routing and board card facts.
import { describe, expect, test } from "bun:test";
import { canonicalHash } from "../../../../src/web/ui-state/canonicalHash";
import { cardMeta } from "../../../../src/web/ui-state/cardMeta";
import { resolveHashRoute } from "../../../../src/web/ui-state/resolveHashRoute";
import { routeFromHash } from "../../../../src/web/ui-state/routeFromHash";

describe("routeFromHash", () => {
  test("a bare view hash resolves to that view", () => {
    expect(routeFromHash("#/board")).toEqual({ name: "board", id: null });
    expect(routeFromHash("#/list")).toEqual({ name: "list", id: null });
  });

  test("a query string belongs to view state, not to the view name", () => {
    // Regression: "#/list?status=doing" used to parse as a view named
    // "list?status=doing", which fell back to the board and made hash-backed
    // list filters unreachable.
    expect(routeFromHash("#/list?status=doing")).toEqual({ name: "list", id: null });
    expect(routeFromHash("#/list?status=doing&q=reconnect")).toEqual({ name: "list", id: null });
    expect(routeFromHash("#/board?x=1")).toEqual({ name: "board", id: null });
  });

  test("an item hash carries a positive integer id", () => {
    expect(routeFromHash("#/item/12")).toEqual({ name: "item", id: 12 });
    expect(routeFromHash("#/item/12?tab=edit")).toEqual({ name: "item", id: 12 });
    expect(routeFromHash("#/item/abc")).toEqual({ name: "item", id: null });
    expect(routeFromHash("#/item/0")).toEqual({ name: "item", id: null });
    expect(routeFromHash("#/item/-3")).toEqual({ name: "item", id: null });
  });

  test("an empty, missing, or hostile hash has no view name", () => {
    expect(routeFromHash("")).toEqual({ name: "backlog", id: null }); // default route
    expect(routeFromHash(undefined)).toEqual({ name: "backlog", id: null });
    expect(routeFromHash("#/")).toEqual({ name: null, id: null });
    expect(routeFromHash(42)).toEqual({ name: "backlog", id: null });
  });
});

describe("resolveHashRoute", () => {
  const views: Record<string, { href?: string }> = {
    board: { href: "#/board" },
    backlog: { href: "#/backlog" },
    list: { href: "#/list" },
    detail: { href: "#/item" },
  };

  test("selects the list view for a filtered hash", () => {
    const route = resolveHashRoute(views, "#/list?status=doing");
    expect(route.name).toBe("list");
    expect(route.view).toBe(views["list"]!);
    expect(route.params).toEqual({});
  });

  test("passes the item id through to the detail view", () => {
    expect(resolveHashRoute(views, "#/item/7")).toMatchObject({ name: "item", params: { id: 7 } });
    expect(resolveHashRoute(views, "#/item/7").view).toBe(views["detail"]!);
  });

  test("unknown views and prototype keys fall back to the backlog", () => {
    for (const hash of ["#/nope", "#/constructor", "#/toString", "#/__proto__", "#/"]) {
      const route = resolveHashRoute(views, hash);
      expect(route.view, hash).toBe(views["backlog"]!);
      expect(route.name, hash).toBe("backlog");

    }
  });

  test("an item id that is not a positive integer falls back to the backlog", () => {
    expect(resolveHashRoute(views, "#/item/abc").view).toBe(views["backlog"]!);
    expect(resolveHashRoute(views, "#/item/0").view).toBe(views["backlog"]!);
  });

  test("a registry in any order still resolves every route", () => {
    const reversed: Record<string, { href?: string }> = {};
    for (const [key, value] of Object.entries(views).reverse()) {
      reversed[key] = value;
    }
    expect(resolveHashRoute(reversed, "#/list").name).toBe("list");
    expect(resolveHashRoute(reversed, "#/item/3").name).toBe("item");
  });
});

describe("canonicalHash", () => {
  const views: Record<string, { href?: string }> = {
    board: { href: "#/board" },
    backlog: { href: "#/backlog" },
    list: { href: "#/list" },
    detail: { href: "#/item" },
  };

  test("a recognised route is returned untouched, query included", () => {
    // The query is view state (list filters), never routing: canonicalising
    // must not strip it.
    expect(canonicalHash(views, "#/backlog")).toBe("#/backlog");
    expect(canonicalHash(views, "#/board")).toBe("#/board");
    expect(canonicalHash(views, "#/list?status=doing&q=tree")).toBe("#/list?status=doing&q=tree");
    expect(canonicalHash(views, "#/item/12")).toBe("#/item/12");
  });

  test("a bare URL, an unknown hash, and an unusable item id become the default view", () => {
    // These all *render* the fallback view, so the URL has to say so — otherwise
    // the address bar disagrees with the page and no nav entry is current.
    for (const hash of ["", "#/", "#/nope", "#/constructor", "#/__proto__", "#/item/abc", "#/item/0"]) {
      expect(canonicalHash(views, hash), hash).toBe("#/backlog");
    }
  });

  test("the canonical hash comes from the fallback view's own href", () => {
    // A registry without a backlog falls back to its first view, and the URL
    // follows that view rather than a hard-coded default.
    expect(canonicalHash({ board: { href: "#/board" } }, "#/nope")).toBe("#/board");
    expect(canonicalHash({ detail: { href: "#/item" }, board: { href: "#/board" } }, "")).toBe("#/item");
  });

  test("a hostile or empty registry still yields a usable hash", () => {
    expect(canonicalHash(null, "#/nope")).toBe("#/backlog");
    expect(canonicalHash({}, "#/nope")).toBe("#/backlog");
    expect(canonicalHash(views, 42)).toBe("#/backlog");
    expect(canonicalHash(views, undefined)).toBe("#/backlog");
    // A registration with no href cannot be navigated to, so the default wins.
    expect(canonicalHash({ backlog: {} }, "#/nope")).toBe("#/backlog");
  });
});

// --- board card facts --------------------------------------------------------

describe("cardMeta", () => {
  test("reports the comment count with a singular/plural label", () => {
    expect(cardMeta({ commentCount: 0 }).commentLabel).toBe("0 comments");
    expect(cardMeta({ commentCount: 1 }).commentLabel).toBe("1 comment");
    expect(cardMeta({ commentCount: 7 }).commentLabel).toBe("7 comments");
  });

  test("zero comments render nothing, counts render as digits", () => {
    expect(cardMeta({ commentCount: 0 }).commentText).toBe("");
    expect(cardMeta({ commentCount: 3 }).commentText).toBe("3");
  });

  test("a missing or invalid count is treated as zero, never NaN on the card", () => {
    expect(cardMeta({}).commentCount).toBe(0);
    expect(cardMeta({ commentCount: null }).commentCount).toBe(0);
    expect(cardMeta({ commentCount: Number.NaN }).commentCount).toBe(0);
    expect(cardMeta({ commentCount: "lots" }).commentCount).toBe(0);
    expect(cardMeta({ commentCount: -3 }).commentCount).toBe(0);
    expect(cardMeta({ commentCount: 2.9 }).commentCount).toBe(2);
    expect(cardMeta(undefined).commentCount).toBe(0);
  });

  test("marks agent assignees explicitly, and only agents", () => {
    expect(cardMeta({ assignee: { id: 1, name: "csr-agent", kind: "agent" } })).toMatchObject({
      isAgent: true,
      agentLabel: "Assigned to agent csr-agent",
    });
    expect(cardMeta({ assignee: { id: 2, name: "bahman", kind: "human" } })).toMatchObject({ isAgent: false, agentLabel: "" });
    expect(cardMeta({ assignee: null })).toMatchObject({ isAgent: false, agentLabel: "" });
    expect(cardMeta({}).isAgent).toBe(false);
    expect(cardMeta({ assignee: { kind: "agent" } })).toMatchObject({ isAgent: true, agentLabel: "Assigned to agent " });
  });
});

