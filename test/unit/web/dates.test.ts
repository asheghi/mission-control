import { describe, expect, test } from "bun:test";
import { addDays } from "../../../src/web/lib/dates/addDays";
import { daysUntil } from "../../../src/web/lib/dates/daysUntil";
import { dueState } from "../../../src/web/lib/dates/dueState";
import { formatDueDate } from "../../../src/web/lib/dates/formatDueDate";
import { localToday } from "../../../src/web/lib/dates/localToday";
import { relativeTime } from "../../../src/web/lib/dates/relativeTime";

describe("calendar-date helpers", () => {
  test("localToday formats the local calendar day", () => {
    expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  test("addDays crosses month and year boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  test("daysUntil counts whole calendar days, DST-safe", () => {
    expect(daysUntil("2026-03-30", "2026-03-28")).toBe(2);
    expect(daysUntil("2026-03-28", "2026-03-30")).toBe(-2);
    expect(daysUntil("2026-11-02", "2026-10-31")).toBe(2);
  });

  test("dueState buckets overdue, today, soon, and later", () => {
    const today = "2026-12-13";
    expect(dueState("2026-12-12", today)).toBe("overdue");
    expect(dueState("2026-12-13", today)).toBe("today");
    expect(dueState("2026-12-20", today)).toBe("soon");
    expect(dueState("2026-12-21", today)).toBe("later");
  });

  test("formatDueDate names the nearby days", () => {
    const today = "2026-12-13";
    expect(formatDueDate("2026-12-13", today)).toBe("Today");
    expect(formatDueDate("2026-12-14", today)).toBe("Tomorrow");
    expect(formatDueDate("2026-12-12", today)).toBe("Yesterday");
    expect(formatDueDate("2026-12-25", today)).not.toBe("");
  });

  test("relativeTime reads as natural language", () => {
    const now = Date.parse("2026-12-13T12:00:00Z");
    expect(relativeTime("2026-12-13T11:59:50Z", now)).toBe("just now");
    expect(relativeTime("2026-12-13T09:00:00Z", now)).toContain("3 hours");
    expect(relativeTime("2026-12-12T12:00:00Z", now)).toBe("yesterday");
  });
});
