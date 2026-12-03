import { describe, expect, it } from "vitest";
import { computeStreak, daysWithRows, lastDays, sumByDay, weekdayShort } from "./week";

describe("lastDays", () => {
  it("ends on today, oldest first", () => {
    expect(lastDays("2026-11-08", 3)).toEqual(["2026-11-06", "2026-11-07", "2026-11-08"]);
    expect(lastDays("2026-03-02", 7)[0]).toBe("2026-02-24");
    expect(lastDays("2026-11-08", 7)).toHaveLength(7);
  });
});

describe("sumByDay", () => {
  it("groups by the person's local day, not UTC", () => {
    // 20:00 UTC on 7 Nov is 01:30 on 8 Nov in Kolkata
    const rows = [
      { logged_at: "2026-11-07T20:00:00Z", value: 300 },
      { logged_at: "2026-11-08T05:00:00Z", value: 200 },
      { logged_at: "2026-11-07T05:00:00Z", value: 100 },
    ];
    const kolkata = sumByDay(rows, "Asia/Kolkata");
    expect(kolkata.get("2026-11-08")).toBe(500);
    expect(kolkata.get("2026-11-07")).toBe(100);
    const utc = sumByDay(rows, "UTC");
    expect(utc.get("2026-11-07")).toBe(400);
  });
});

describe("computeStreak", () => {
  const days = (...list: string[]) => new Set(list);

  it("counts consecutive days ending today", () => {
    expect(computeStreak(days("2026-11-06", "2026-11-07", "2026-11-08"), "2026-11-08")).toBe(3);
  });

  it("stays alive when today is still empty but yesterday is logged", () => {
    expect(computeStreak(days("2026-11-06", "2026-11-07"), "2026-11-08")).toBe(2);
  });

  it("is zero once a whole day has been missed", () => {
    expect(computeStreak(days("2026-11-05", "2026-11-06"), "2026-11-08")).toBe(0);
  });

  it("stops at the first gap", () => {
    expect(computeStreak(days("2026-11-08", "2026-11-07", "2026-11-05"), "2026-11-08")).toBe(2);
  });

  it("is zero with nothing logged", () => {
    expect(computeStreak(new Set(), "2026-11-08")).toBe(0);
  });
});

describe("daysWithRows and weekdayShort", () => {
  it("collects distinct local days", () => {
    const set = daysWithRows(
      [{ logged_at: "2026-11-07T20:00:00Z" }, { logged_at: "2026-11-08T05:00:00Z" }],
      "Asia/Kolkata",
    );
    expect([...set]).toEqual(["2026-11-08"]);
  });

  it("names the weekday", () => {
    expect(weekdayShort("2026-11-08")).toBe("Sun");
    expect(weekdayShort("2026-11-09")).toBe("Mon");
  });
});
