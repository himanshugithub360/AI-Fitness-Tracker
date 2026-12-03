import { describe, expect, it } from "vitest";
import {
  formatAmount,
  parseAmount,
  portionLabel,
  rescale,
  reviewTotals,
  saveItemsSchema,
  toReviewItems,
  toSaveItems,
  type Suggestion,
} from "./review";

const roti: Suggestion = {
  name: "Roti",
  portion: "2 rotis",
  calories: 240,
  proteinG: 8,
  carbsG: 44,
  fatG: 4,
  confidence: 0.9,
};
const dal: Suggestion = {
  name: "Dal",
  portion: "1 bowl",
  calories: 230,
  proteinG: 12.25,
  carbsG: 30,
  fatG: 0,
  confidence: 0.4,
  macroMismatch: true,
};

describe("amounts", () => {
  it("formats and parses", () => {
    expect(formatAmount(240.4, "calories")).toBe("240");
    expect(formatAmount(12.25, "proteinG")).toBe("12.3");
    expect(formatAmount(0, "fatG")).toBe("");
    expect(formatAmount(0, "calories")).toBe("0");
    expect(parseAmount("12,5", "proteinG")).toBe(12.5);
    expect(parseAmount("", "fatG")).toBe(0);
    expect(parseAmount("", "calories")).toBeNaN();
    expect(parseAmount("abc", "carbsG")).toBeNaN();
  });
});

describe("toReviewItems", () => {
  it("makes one editable card per suggestion", () => {
    const [a, b] = toReviewItems([roti, dal], "photo");
    expect(a).toMatchObject({
      key: "photo-0",
      factor: 1,
      calories: "240",
      proteinG: "8",
      level: "high",
    });
    expect(b).toMatchObject({ level: "low", macroMismatch: true, fatG: "" });
  });

  it("handles suggestions without a confidence", () => {
    const [item] = toReviewItems([{ ...roti, confidence: undefined }]);
    expect(item.confidence).toBeNull();
    expect(item.level).toBeNull();
  });
});

describe("rescale", () => {
  it("scales every number with the portion", () => {
    const [item] = toReviewItems([roti]);
    const double = rescale(item, 2);
    expect(double).toMatchObject({ factor: 2, calories: "480", proteinG: "16", carbsG: "88" });
    expect(portionLabel(double)).toBe("2 × 2 rotis");
    const back = rescale(double, 1);
    expect(back.calories).toBe("240");
    expect(portionLabel(back)).toBe("2 rotis");
  });

  it("keeps the factor between a quarter and five, in quarter steps", () => {
    const [item] = toReviewItems([roti]);
    expect(rescale(item, 0).factor).toBe(0.25);
    expect(rescale(item, 9).factor).toBe(5);
    expect(rescale(item, 1.3).factor).toBe(1.25);
    expect(rescale(item, 1)).toBe(item);
  });

  it("leaves numbers the person is still typing alone", () => {
    const [item] = toReviewItems([roti]);
    const scaled = rescale({ ...item, proteinG: "abc" }, 2);
    expect(scaled.proteinG).toBe("abc");
    expect(scaled.calories).toBe("480");
  });
});

describe("totals and saving", () => {
  it("adds up the cards, ignoring unreadable numbers", () => {
    const items = toReviewItems([roti, dal]);
    expect(reviewTotals(items)).toEqual({ calories: 470, proteinG: 20.3, carbsG: 74, fatG: 4 });
    expect(reviewTotals([{ ...items[0], calories: "x" }]).calories).toBe(0);
  });

  it("builds the save list with the portion in the name", () => {
    const items = toReviewItems([roti, dal]);
    const result = toSaveItems([rescale(items[0], 1.5), items[1]]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items[0]).toEqual({
      name: "Roti, 1.5 × 2 rotis",
      calories: 360,
      proteinG: 12,
      carbsG: 66,
      fatG: 6,
      confidence: 0.9,
    });
    expect(result.items[1].name).toBe("Dal, 1 bowl");
    expect(
      saveItemsSchema.safeParse({
        day: "2026-12-03",
        meal: "lunch",
        source: "photo",
        items: result.items,
      }).success,
    ).toBe(true);
  });

  it("does not repeat a portion already in the name", () => {
    const [item] = toReviewItems([{ ...roti, name: "2 rotis", portion: "2 rotis" }]);
    const result = toSaveItems([item]);
    expect(result.ok && result.items[0].name).toBe("2 rotis");
  });

  it("explains the first problem", () => {
    const [item] = toReviewItems([roti]);
    expect(toSaveItems([])).toEqual({ ok: false, error: "Keep at least one item." });
    expect(toSaveItems([{ ...item, name: " " }])).toEqual({
      ok: false,
      error: "Every item needs a name.",
    });
    expect(toSaveItems([{ ...item, calories: "" }])).toEqual({
      ok: false,
      error: "Enter the calories for Roti.",
    });
    expect(toSaveItems([{ ...item, fatG: "-2" }])).toEqual({
      ok: false,
      error: "Check the numbers for Roti.",
    });
  });

  it("rejects bad input on the server", () => {
    const base = { day: "2026-12-03", meal: "lunch", source: "photo" };
    const item = { name: "Roti", calories: 100, proteinG: 1, carbsG: 1, fatG: 1, confidence: null };
    expect(saveItemsSchema.safeParse({ ...base, items: [] }).success).toBe(false);
    expect(saveItemsSchema.safeParse({ ...base, source: "magic", items: [item] }).success).toBe(
      false,
    );
    expect(saveItemsSchema.safeParse({ ...base, items: Array(13).fill(item) }).success).toBe(false);
    expect(saveItemsSchema.safeParse({ ...base, items: [{ ...item, calories: -1 }] }).success).toBe(
      false,
    );
    expect(saveItemsSchema.safeParse({ ...base, day: "2026-13-40", items: [item] }).success).toBe(
      false,
    );
  });
});
