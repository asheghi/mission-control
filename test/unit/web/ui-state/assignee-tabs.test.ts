// Assignee selection and description-tab keyboard math.
import { describe, expect, test } from "bun:test";
import { resolveAssignableParticipant } from "../../../../src/web/ui-state/resolveAssignableParticipant";
import { tabIndexForKey } from "../../../../src/web/ui-state/tabIndexForKey";

describe("resolveAssignableParticipant", () => {
  const roster = [
    { id: 1, name: "bahman" },
    { id: 7, name: "csr-agent" },
  ];

  // Regression: the control was set to the assignee id before its options
  // existed, so the select fell back to "Unassigned" while the item was assigned.
  test("returns the id only when the roster can represent it", () => {
    expect(resolveAssignableParticipant({ id: 7 }, roster)).toBe("7");
    expect(resolveAssignableParticipant({ id: 1 }, roster)).toBe("1");
  });

  test("returns empty (explicit Unassigned) when the participant is unknown", () => {
    expect(resolveAssignableParticipant({ id: 99 }, roster)).toBe("");
    expect(resolveAssignableParticipant({ id: 7 }, [])).toBe("");
    expect(resolveAssignableParticipant({ id: 7 }, undefined as unknown as { id: number }[])).toBe("");
  });

  test("an unassigned item is empty, never \"undefined\"", () => {
    expect(resolveAssignableParticipant(null, roster)).toBe("");
    expect(resolveAssignableParticipant(undefined, roster)).toBe("");
    expect(resolveAssignableParticipant({}, roster)).toBe("");
    expect(resolveAssignableParticipant({ id: null as unknown as number }, roster)).toBe("");
  });

  test("matches on numeric value, not on object identity or string form", () => {
    expect(resolveAssignableParticipant({ id: 7 }, [{ id: "7" as unknown as number }])).toBe("7");
    expect(resolveAssignableParticipant({ id: 7 }, [{ id: 8 }])).toBe("");
  });
});

// --- description tabs --------------------------------------------------------

describe("tabIndexForKey", () => {
  test("arrows wrap within the tablist", () => {
    expect(tabIndexForKey("ArrowRight", 0, 2)).toBe(1);
    expect(tabIndexForKey("ArrowRight", 1, 2)).toBe(0);
    expect(tabIndexForKey("ArrowLeft", 0, 2)).toBe(1);
    expect(tabIndexForKey("ArrowLeft", 1, 2)).toBe(0);
  });

  test("Home and End jump to the ends", () => {
    expect(tabIndexForKey("Home", 1, 2)).toBe(0);
    expect(tabIndexForKey("End", 0, 2)).toBe(1);
    expect(tabIndexForKey("Home", 1, 5)).toBe(0);
    expect(tabIndexForKey("End", 0, 5)).toBe(4);
  });

  test("unhandled keys return null so the host does not preventDefault", () => {
    expect(tabIndexForKey("Enter", 0, 2)).toBeNull();
    expect(tabIndexForKey("Tab", 0, 2)).toBeNull();
    expect(tabIndexForKey("ArrowUp", 0, 2)).toBeNull();
    expect(tabIndexForKey("a", 0, 2)).toBeNull();
  });

  test("degenerate tablists and indexes stay in range", () => {
    expect(tabIndexForKey("ArrowRight", 0, 0)).toBeNull();
    expect(tabIndexForKey("ArrowRight", -3, 2)).toBe(1);
    expect(tabIndexForKey("ArrowRight", 99, 2)).toBe(0);
    expect(tabIndexForKey("ArrowRight", Number.NaN, 2)).toBe(1);
  });
});
