import { describe, expect, it } from "vitest";
import {
  activityLoggedAt,
  estimateBurn,
  QUICK_ACTIVITIES,
  sumActivities,
  toActivityEntry,
} from "./catalog";
import { activitySchema, activityUpdateSchema } from "./schema";

describe("estimateBurn", () => {
  it("is MET x kilograms x hours", () => {
    expect(estimateBurn(9.8, 70, 60)).toBe(686); // an hour of running
    expect(estimateBurn(9.8, 70, 30)).toBe(343);
    expect(estimateBurn(3.5, 80, 45)).toBe(210);
  });

  it("is zero without a duration or a weight", () => {
    expect(estimateBurn(5, 70, 0)).toBe(0);
    expect(estimateBurn(5, 0, 30)).toBe(0);
    expect(estimateBurn(5, 70, Number.NaN)).toBe(0);
  });

  it("has a sensible MET for every quick activity", () => {
    for (const activity of QUICK_ACTIVITIES) {
      expect(activity.met).toBeGreaterThan(1);
      expect(activity.met).toBeLessThan(15);
    }
  });
});

describe("activityLoggedAt", () => {
  const now = new Date("2026-11-08T10:15:00Z");

  it("uses now for today", () => {
    expect(activityLoggedAt("2026-11-08", "UTC", now)).toEqual(now);
  });

  it("uses local midday for another day", () => {
    expect(activityLoggedAt("2026-11-07", "Asia/Kolkata", now).toISOString()).toBe(
      "2026-11-07T06:30:00.000Z",
    );
  });
});

describe("activitySchema", () => {
  const valid = { day: "2026-11-08", name: " Swimming ", minutes: "45", calories: "" };

  it("reads form text, trims and treats empty calories as zero", () => {
    const result = activitySchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Swimming");
      expect(result.data.minutes).toBe(45);
      expect(result.data.calories).toBe(0);
    }
  });

  it("requires a name and whole minutes in range", () => {
    expect(activitySchema.safeParse({ ...valid, name: "" }).success).toBe(false);
    expect(activitySchema.safeParse({ ...valid, minutes: "" }).success).toBe(false);
    expect(activitySchema.safeParse({ ...valid, minutes: "0" }).success).toBe(false);
    expect(activitySchema.safeParse({ ...valid, minutes: "30.5" }).success).toBe(false);
    expect(activitySchema.safeParse({ ...valid, minutes: "2000" }).success).toBe(false);
  });

  it("rejects negative calories and bad days", () => {
    expect(activitySchema.safeParse({ ...valid, calories: "-1" }).success).toBe(false);
    expect(activitySchema.safeParse({ ...valid, day: "2026-02-30" }).success).toBe(false);
  });

  it("requires a real id to update", () => {
    expect(activityUpdateSchema.safeParse({ ...valid, id: "x" }).success).toBe(false);
  });
});

describe("sums", () => {
  it("adds minutes and calories", () => {
    const rows = [
      toActivityEntry({
        id: "a",
        name: "Run",
        duration_min: "30",
        calories_burned: "320.5",
        logged_at: "x",
      }),
      toActivityEntry({
        id: "b",
        name: "Yoga",
        duration_min: 45,
        calories_burned: null,
        logged_at: "x",
      }),
    ];
    expect(sumActivities(rows)).toEqual({ minutes: 75, calories: 321, sessions: 2 });
    expect(sumActivities([])).toEqual({ minutes: 0, calories: 0, sessions: 0 });
  });
});
