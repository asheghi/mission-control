// Unit tests for the board's pure move/drag decisions: which column a keyboard
// move lands in, and whether a drop payload really is the card being dragged.
import { describe, expect, test } from "bun:test";
import { BOARD_STATUSES } from "../../../src/web/features/board/boardStatuses";
import { clampedStatusTarget } from "../../../src/web/features/board/data/clampedStatusTarget";
import { isPositiveId } from "../../../src/web/lib/isPositiveId";
import { validateInternalDragId } from "../../../src/web/features/board/data/validateInternalDragId";
import { describeValue } from "../../helpers/web/describeValue";

// --- keyboard/clamped status moves -------------------------------------------

describe("clampedStatusTarget", () => {
  test("moves one column in each direction", () => {
    expect(clampedStatusTarget("todo", 1)).toBe("doing");
    expect(clampedStatusTarget("doing", 1)).toBe("blocked");
    expect(clampedStatusTarget("blocked", 1)).toBe("done");
    expect(clampedStatusTarget("done", -1)).toBe("blocked");
    expect(clampedStatusTarget("blocked", -1)).toBe("doing");
    expect(clampedStatusTarget("doing", -1)).toBe("todo");
  });

  test("clamps at the left boundary", () => {
    // The first column has nowhere to go: the caller compares the result with
    // the current status and skips the move, so a clamped no-op is the signal.
    expect(clampedStatusTarget("todo", -1)).toBe("todo");
    expect(clampedStatusTarget("todo", -99)).toBe("todo");
    expect(clampedStatusTarget("doing", -5)).toBe("todo");
    expect(clampedStatusTarget("done", -3)).toBe("todo");
    expect(clampedStatusTarget("done", -1000)).toBe("todo");
  });

  test("clamps at the right boundary", () => {
    expect(clampedStatusTarget("done", 1)).toBe("done");
    expect(clampedStatusTarget("done", 99)).toBe("done");
    expect(clampedStatusTarget("blocked", 5)).toBe("done");
    expect(clampedStatusTarget("todo", 3)).toBe("done");
    expect(clampedStatusTarget("todo", 1000)).toBe("done");
  });

  test("an offset of zero is always the current column", () => {
    for (const status of BOARD_STATUSES) {
      expect(clampedStatusTarget(status, 0), status).toBe(status);
    }
  });

  test("truncates a fractional offset instead of drifting between columns", () => {
    // Offsets come from ±1 key presses today, but a fractional value must not
    // be able to land between two columns.
    expect(clampedStatusTarget("todo", 1.9)).toBe("doing");
    expect(clampedStatusTarget("todo", 0.4)).toBe("todo");
    expect(clampedStatusTarget("blocked", -0.5)).toBe("blocked");
    expect(clampedStatusTarget("done", -1.5)).toBe("blocked");
  });

  test("a non-finite offset is treated as no move", () => {
    // `Math.trunc(NaN)` is NaN and every comparison against NaN is false, so an
    // unguarded implementation would index the status list with NaN and return
    // `undefined`, which is not a status at all.
    for (const offset of [NaN, Infinity, -Infinity]) {
      expect(clampedStatusTarget("doing", offset), String(offset)).toBe("doing");
    }
  });

  test("every result is a real board status", () => {
    // The result is written straight into the move call and then into a PATCH,
    // so it must always be one of the four columns rather than `undefined`.
    for (const status of BOARD_STATUSES) {
      for (const offset of [-4, -3, -2, -1, 0, 1, 2, 3, 4, NaN, Infinity, -Infinity, 1.5, -1.5]) {
        const target = clampedStatusTarget(status, offset);
        expect(BOARD_STATUSES, `${status} ${String(offset)} -> ${target}`).toContain(target);
      }
    }
  });
});

// --- internal drag validation ------------------------------------------------

describe("validateInternalDragId", () => {
  test("accepts the exact canonical id of the active drag", () => {
    for (const id of [1, 7, 42, 999, Number.MAX_SAFE_INTEGER]) {
      expect(validateInternalDragId(String(id), id), String(id)).toBe(id);
    }
  });

  test("rejects a payload that is not a canonical decimal id", () => {
    // A drop payload is attacker-influenced: any page in the browser, an
    // extension, or a stale drag can put arbitrary text on the dataTransfer.
    // Only the canonical decimal form the card itself wrote is accepted.
    //
    // Note on coverage: the load-bearing check here is the round-trip
    // `payload === String(Number(payload))`, not the `/^\d+$/` shape test that
    // precedes it — exhaustive search over hostile short strings finds no input
    // the shape test rejects that the round-trip would accept. These assertions
    // pin the observable contract; they do not claim the shape test is
    // independently exercised.
    for (const payload of [
      "007",
      " 7",
      "7 ",
      "+7",
      "-7",
      "7.0",
      "7e0",
      "0x7",
      "7n",
      "",
      " ",
      "abc",
      "{}",
      '{"id":7}',
      "null",
      "undefined",
      "NaN",
      "Infinity",
    ]) {
      expect(validateInternalDragId(payload, 7), JSON.stringify(payload)).toBeNull();
    }
    // Non-string payloads are rejected: `getData` returns a string or nothing.
    for (const payload of [7, null, undefined, {}, [], true, 7n]) {
      expect(validateInternalDragId(payload, 7), describeValue(payload)).toBeNull();
    }
  });

  test("rejects negative and zero payloads even when they match", () => {
    // There is no card for id 0 or a negative id, so matching one would mean
    // the board is about to PATCH a nonexistent item.
    expect(validateInternalDragId("0", 0)).toBeNull();
    expect(validateInternalDragId("-1", -1)).toBeNull();
    expect(validateInternalDragId("0", 7)).toBeNull();
    expect(validateInternalDragId("-7", 7)).toBeNull();
  });

  test("rejects a malformed active drag id", () => {
    // Without an active internal drag there is nothing to validate against, so
    // any drop — including one carrying a plausible id — is ignored. This is
    // what keeps an external drop (a text snippet, a link, a file) from moving
    // a card.
    for (const active of [null, 0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 2, "7", undefined]) {
      expect(validateInternalDragId("7", active as number | null), String(active)).toBeNull();
    }
  });

  test("rejects a payload that does not match the active drag", () => {
    // The exact mismatch this guard exists for: a drag that was started for one
    // card cannot be completed as another card, and a stale payload from a
    // previous drag cannot move the card being dragged now.
    expect(validateInternalDragId("8", 7)).toBeNull();
    expect(validateInternalDragId("7", 8)).toBeNull();
    expect(validateInternalDragId("9", 7)).toBeNull();
    expect(validateInternalDragId("70", 7)).toBeNull();
    expect(validateInternalDragId("7", 70)).toBeNull();
    // A canonical but unrelated external id stays rejected.
    expect(validateInternalDragId("12345", 7)).toBeNull();
  });

  test("a payload beyond the safe integer range is rejected", () => {
    // `Number("9007199254740993")` rounds, so accepting it would move a card
    // whose id is not the one on the payload.
    expect(validateInternalDragId("9007199254740993", 9007199254740992)).toBeNull();
  });
});

// --- shared id guards --------------------------------------------------------

describe("isPositiveId", () => {
  test("accepts only positive safe integers", () => {
    for (const value of [1, 7, 42, Number.MAX_SAFE_INTEGER]) {
      expect(isPositiveId(value), describeValue(value)).toBe(true);
    }
    for (const value of [
      0,
      -1,
      -7,
      1.5,
      NaN,
      Infinity,
      -Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      "7",
      "",
      null,
      undefined,
      {},
      [],
      true,
      7n,
    ]) {
      expect(isPositiveId(value), describeValue(value)).toBe(false);
    }
  });

  test("accepts exactly the ids the drag guard accepts", () => {
    // The two guards must agree: `validateInternalDragId` compares a parsed
    // payload against the active id using this predicate, and `moveItem` uses
    // it again before issuing the PATCH. A disagreement would let a drop pass
    // validation and then be dropped by the move.
    for (const id of [1, 7, 42, Number.MAX_SAFE_INTEGER]) {
      expect(validateInternalDragId(String(id), id)).toBe(id);
      expect(isPositiveId(id)).toBe(true);
    }
  });
});
