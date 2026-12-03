import { describe, expect, it } from "vitest";
import {
  checkinSchema,
  deleteAccountSchema,
  isMissingTable,
  profileSettingsSchema,
  waterSchema,
  waterTargetMl,
  weightLogSchema,
} from "./metrics";

describe("waterTargetMl", () => {
  it("is about 35 ml per kilo in whole glasses", () => {
    expect(waterTargetMl(76)).toBe(2750); // 2660 ml, rounded to 250
    expect(waterTargetMl(60)).toBe(2000);
  });

  it("stays between 1.5 and 4.5 litres, with a default when weight is unknown", () => {
    expect(waterTargetMl(30)).toBe(1500);
    expect(waterTargetMl(200)).toBe(4500);
    expect(waterTargetMl(null)).toBe(2500);
    expect(waterTargetMl(undefined)).toBe(2500);
  });
});

describe("weightLogSchema", () => {
  it("keeps kilograms and converts pounds, to one decimal", () => {
    expect(weightLogSchema.parse({ units: "metric", weight: "76.04" })).toEqual({ weightKg: 76 });
    expect(weightLogSchema.parse({ units: "imperial", weight: "168" })).toEqual({ weightKg: 76.2 });
  });

  it("rejects missing, zero and impossible weights", () => {
    expect(weightLogSchema.safeParse({ units: "metric", weight: "" }).success).toBe(false);
    expect(weightLogSchema.safeParse({ units: "metric", weight: "0" }).success).toBe(false);
    expect(weightLogSchema.safeParse({ units: "metric", weight: "9" }).success).toBe(false);
    expect(weightLogSchema.safeParse({ units: "imperial", weight: "2000" }).success).toBe(false);
  });
});

describe("waterSchema", () => {
  it("takes a non-zero whole number of millilitres", () => {
    expect(waterSchema.parse({ delta: "250" })).toEqual({ delta: 250 });
    expect(waterSchema.parse({ delta: "-250" })).toEqual({ delta: -250 });
    expect(waterSchema.safeParse({ delta: "0" }).success).toBe(false);
    expect(waterSchema.safeParse({ delta: "" }).success).toBe(false);
    expect(waterSchema.safeParse({ delta: "99999" }).success).toBe(false);
  });
});

describe("checkinSchema", () => {
  it("accepts sleep, mood, or both", () => {
    expect(checkinSchema.parse({ sleep: "7.5", mood: "" })).toEqual({
      sleep: 7.5,
      mood: undefined,
    });
    expect(checkinSchema.parse({ sleep: "", mood: "4" })).toEqual({ sleep: undefined, mood: 4 });
    expect(checkinSchema.safeParse({ sleep: "6", mood: "3" }).success).toBe(true);
  });

  it("needs at least one, and keeps them in range", () => {
    expect(checkinSchema.safeParse({ sleep: "", mood: "" }).success).toBe(false);
    expect(checkinSchema.safeParse({ sleep: "25", mood: "" }).success).toBe(false);
    expect(checkinSchema.safeParse({ sleep: "", mood: "6" }).success).toBe(false);
  });
});

describe("profileSettingsSchema", () => {
  it("checks the timezone is real", () => {
    const ok = { displayName: " Asha ", units: "metric", timezone: "Asia/Kolkata" };
    expect(profileSettingsSchema.parse(ok).displayName).toBe("Asha");
    expect(profileSettingsSchema.safeParse({ ...ok, timezone: "Mars/Base" }).success).toBe(false);
    expect(profileSettingsSchema.safeParse({ ...ok, displayName: " " }).success).toBe(false);
    expect(profileSettingsSchema.safeParse({ ...ok, units: "cubits" }).success).toBe(false);
  });
});

describe("deleteAccountSchema", () => {
  it("needs the exact word DELETE", () => {
    expect(deleteAccountSchema.safeParse({ confirm: "DELETE" }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirm: " DELETE " }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirm: "delete" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirm: "" }).success).toBe(false);
  });
});

describe("isMissingTable", () => {
  it("recognises a table that has not been created", () => {
    expect(isMissingTable({ code: "PGRST205", message: "x" })).toBe(true);
    expect(isMissingTable({ code: "42P01", message: "x" })).toBe(true);
    expect(
      isMissingTable({
        message: "Could not find the table 'public.daily_metrics' in the schema cache",
      }),
    ).toBe(true);
    expect(isMissingTable({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });
});
