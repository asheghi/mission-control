// Primary navigation and the live indicator.
import { describe, expect, test } from "bun:test";
import { liveIndicatorState } from "../../../../src/web/ui-state/liveIndicatorState";
import { navigationState } from "../../../../src/web/ui-state/navigationState";
import type { NavEntry } from "../../../../src/web/ui-state/types";

describe("navigationState", () => {
  const nav: NavEntry[] = [
    { name: "board", title: "Board", href: "#/board" },
    { name: "list", title: "List", href: "#/list" },
  ];

  test("marks the matching view active", () => {
    expect(navigationState(nav, "#/board")).toEqual({ current: 0, active: [true, false] });
    expect(navigationState(nav, "#/list")).toEqual({ current: 1, active: [false, true] });
  });

  // Regression: "#/list?status=doing" was compared verbatim against "#/list",
  // so no nav item was marked active (and no aria-current was set) whenever the
  // list carried filters.
  test("a filtered list route still marks List active", () => {
    expect(navigationState(nav, "#/list?status=doing")).toEqual({ current: 1, active: [false, true] });
    expect(navigationState(nav, "#/list?status=doing&q=parse")).toEqual({ current: 1, active: [false, true] });
    expect(navigationState(nav, "#/list?assignee=7")).toEqual({ current: 1, active: [false, true] });
  });

  test("an item route highlights the section that owns it", () => {
    expect(navigationState(nav, "#/item/12")).toEqual({ current: 0, active: [true, false] });
    expect(navigationState(nav, "#/item/12?tab=edit")).toEqual({ current: 0, active: [true, false] });
    expect(navigationState(nav, "#/item/12", "list")).toEqual({ current: 1, active: [false, true] });
  });

  test("unknown and hostile routes highlight nothing", () => {
    for (const hash of ["#/nope", "#/constructor", "#/toString", "#/__proto__"]) {
      expect(navigationState(nav, hash), hash).toEqual({ current: -1, active: [false, false] });
    }
  });

  test("never marks more than one entry active", () => {
    const duplicates: NavEntry[] = [
      { name: "list", title: "List", href: "#/list" },
      { name: "list", title: "List again", href: "#/list" },
    ];
    const state = navigationState(duplicates, "#/list?q=x");
    expect(state.active.filter(Boolean)).toHaveLength(1);
    expect(state.active[0]).toBe(true);
  });

  test("falls back to the href path when an entry carries no name", () => {
    const unnamed: NavEntry[] = [{ href: "#/board" }, { href: "#/list" }];
    expect(navigationState(unnamed, "#/list?q=1")).toEqual({ current: 1, active: [false, true] });
  });

  test("tolerates degenerate input", () => {
    expect(navigationState([], "#/board")).toEqual({ current: -1, active: [] });
    expect(navigationState(null, "#/board")).toEqual({ current: -1, active: [] });
    expect(navigationState([null], "#/board")).toEqual({ current: -1, active: [false] });
  });
});

// --- live indicator ----------------------------------------------------------

describe("liveIndicatorState", () => {
  // Regression: the state was communicated by colour alone (an "offline" class).
  test("states the connection in words, not by colour", () => {
    const online = liveIndicatorState(true);
    expect(online.connection).toBe("connected");
    expect(online.label).toBe("Live");
    expect(online.subtitle).toBe("");
    expect(online.description).toContain("connected");

    const offline = liveIndicatorState(false);
    expect(offline.connection).toBe("reconnecting");
    expect(offline.title).toContain("reconnecting");
    expect(offline.description.toLowerCase()).toContain("reconnecting");
  });

  test("distinguishes the two states by more than a class name", () => {
    const online = liveIndicatorState(true);
    const offline = liveIndicatorState(false);
    expect(offline.connection).not.toBe(online.connection);
    expect(offline.subtitle).not.toBe(online.subtitle);
    expect(offline.description).not.toBe(online.description);
    expect(offline.title).not.toBe(online.title);
  });

  test("every state carries non-empty accessible text", () => {
    for (const connected of [true, false]) {
      const state = liveIndicatorState(connected);
      for (const field of ["label", "title", "connection", "description"] as const) {
        expect(state[field].length, `${connected}:${field}`).toBeGreaterThan(0);
      }
    }
  });
});
