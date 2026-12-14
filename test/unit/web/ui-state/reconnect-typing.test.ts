// Reconnect backoff and typing detection.
import { describe, expect, test } from "bun:test";
import { RECONNECT_BASE_MS } from "../../../../src/web/ui-state/RECONNECT_BASE_MS";
import { RECONNECT_MAX_MS } from "../../../../src/web/ui-state/RECONNECT_MAX_MS";
import { isActivelyTyping } from "../../../../src/web/ui-state/isActivelyTyping";
import { reconnectDelayMs } from "../../../../src/web/ui-state/reconnectDelayMs";


// --- SSE reconnect backoff ---------------------------------------------------

describe("reconnectDelayMs", () => {
  test("the reconnect bounds are positive numbers", () => {
    expect(RECONNECT_BASE_MS).toBeGreaterThan(0);
    expect(RECONNECT_MAX_MS).toBeGreaterThanOrEqual(RECONNECT_BASE_MS);
  });


  test("grows exponentially from the base delay", () => {
    expect(reconnectDelayMs(1)).toBe(1000);
    expect(reconnectDelayMs(2)).toBe(2000);
    expect(reconnectDelayMs(3)).toBe(4000);
    expect(reconnectDelayMs(4)).toBe(8000);
    expect(reconnectDelayMs(5)).toBe(16000);
  });

  test("is capped so an outage never waits unbounded", () => {
    for (const attempt of [6, 12, 100, 1000]) {
      expect(reconnectDelayMs(attempt)).toBe(RECONNECT_MAX_MS);
    }
    expect(RECONNECT_MAX_MS).toBe(30000);
  });

  test("is monotonic and never exceeds the cap", () => {
    let previous = 0;
    for (let attempt = 1; attempt <= 40; attempt += 1) {
      const delay = reconnectDelayMs(attempt);
      expect(delay).toBeGreaterThanOrEqual(previous);
      expect(delay).toBeLessThanOrEqual(RECONNECT_MAX_MS);
      previous = delay;
    }
  });

  test("degenerate attempts fall back to the base delay", () => {
    expect(reconnectDelayMs(0)).toBe(RECONNECT_BASE_MS);
    expect(reconnectDelayMs(-5)).toBe(RECONNECT_BASE_MS);
    expect(reconnectDelayMs(Number.NaN)).toBe(RECONNECT_BASE_MS);
  });
});

// --- typing detection --------------------------------------------------------

describe("isActivelyTyping", () => {
  test("true for text-entry controls, false otherwise", () => {
    expect(isActivelyTyping({ tagName: "INPUT" })).toBe(true);
    expect(isActivelyTyping({ tagName: "textarea" })).toBe(true);
    expect(isActivelyTyping({ tagName: "SELECT" })).toBe(true);
    expect(isActivelyTyping({ tagName: "BUTTON" })).toBe(false);
    expect(isActivelyTyping({ tagName: "BODY" })).toBe(false);
    expect(isActivelyTyping(null)).toBe(false);
    expect(isActivelyTyping(undefined)).toBe(false);
    expect(isActivelyTyping({ tagName: "" })).toBe(false);
  });
});


describe("web asset hygiene", () => {
  test("builds no DOM with innerHTML, and never uses eval", async () => {
    // Safe DOM construction is a hard requirement for every web asset.
    const dir = new URL("../../../../src/web/ui-state/", import.meta.url);
    for (const file of new Bun.Glob("*.ts").scanSync({ cwd: dir.pathname })) {
      const asset = await Bun.file(new URL(file, dir)).text();
      for (const forbidden of ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval(", "new Function"]) {
        expect(asset, `${file}: ${forbidden}`).not.toContain(forbidden);
      }
    }
  });
});
