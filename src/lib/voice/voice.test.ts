import { describe, expect, it } from "vitest";
import { activityItemsSchema } from "@/lib/activity/schema";
import { mealFromWord, normalizeVoice, spokenTextSchema, type VoiceReply } from "./parse";

const reply = (overrides: Partial<VoiceReply> = {}): VoiceReply => ({
  foods: [
    {
      name: "Roti",
      portion: "2 rotis",
      grams: 80,
      calories: 240,
      proteinG: 8,
      carbsG: 44,
      fatG: 4,
      confidence: 0.9,
    },
  ],
  activities: [{ name: "Brisk walk", minutes: 30, met: 4.3 }],
  meal: "lunch",
  notes: "",
  ...overrides,
});

describe("normalizeVoice", () => {
  it("keeps foods and works out the burn from MET, weight and minutes", () => {
    const result = normalizeVoice(reply(), 80);
    expect(result.foods).toHaveLength(1);
    expect(result.foods[0].name).toBe("Roti");
    // 4.3 MET x 80 kg x 0.5 h = 172
    expect(result.activities).toEqual([{ name: "Brisk walk", minutes: 30, calories: 172 }]);
    expect(result.meal).toBe("lunch");
  });

  it("uses a typical weight when the profile has none", () => {
    const result = normalizeVoice(reply(), null);
    // 4.3 x 70 x 0.5 = 150.5, rounded
    expect(result.activities[0].calories).toBe(151);
  });

  it("drops activities without a name or time and clamps silly MET values", () => {
    const result = normalizeVoice(
      reply({
        activities: [
          { name: "", minutes: 20, met: 5 },
          { name: "Nap", minutes: 0, met: 1 },
          { name: "Rocket", minutes: 60, met: 99 },
          { name: "Mystery", minutes: 60, met: Number.NaN },
        ],
      }),
      70,
    );
    expect(result.activities.map((a) => a.name)).toEqual(["Rocket", "Mystery"]);
    expect(result.activities[0].calories).toBe(1400); // MET capped at 20
    expect(result.activities[1].calories).toBe(280); // unknown MET treated as 4
  });

  it("reads the meal word", () => {
    expect(mealFromWord("Dinner")).toBe("dinner");
    expect(mealFromWord("snacks")).toBe("snack");
    expect(mealFromWord("")).toBeNull();
    expect(mealFromWord("brunch")).toBeNull();
    expect(normalizeVoice(reply({ meal: "" }), 70).meal).toBeNull();
  });

  it("handles a reply with nothing in it", () => {
    const result = normalizeVoice(reply({ foods: [], activities: [] }), 70);
    expect(result.foods).toEqual([]);
    expect(result.activities).toEqual([]);
  });
});

describe("input checks", () => {
  it("limits what can be sent", () => {
    expect(spokenTextSchema.safeParse(" 2 roti ").success).toBe(true);
    expect(spokenTextSchema.safeParse("a").success).toBe(false);
    expect(spokenTextSchema.safeParse("x".repeat(601)).success).toBe(false);
  });

  it("validates activities before saving", () => {
    const base = { day: "2026-12-03", source: "voice" };
    const item = { name: "Walk", minutes: 30, calories: 150 };
    expect(activityItemsSchema.safeParse({ ...base, items: [item] }).success).toBe(true);
    expect(activityItemsSchema.safeParse({ ...base, items: [] }).success).toBe(false);
    expect(
      activityItemsSchema.safeParse({ ...base, items: [{ ...item, minutes: 2.5 }] }).success,
    ).toBe(false);
    expect(
      activityItemsSchema.safeParse({ ...base, source: "manual", items: [item] }).success,
    ).toBe(false);
  });
});
