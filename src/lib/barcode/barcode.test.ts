import { describe, expect, it } from "vitest";
import { cleanBarcode, isValidBarcode, productToSuggestion } from "./barcode";

describe("barcodes", () => {
  it("accepts real EAN-13, EAN-8, UPC-A and GTIN-14 codes", () => {
    expect(isValidBarcode("4006381333931")).toBe(true); // EAN-13
    expect(isValidBarcode("96385074")).toBe(true); // EAN-8
    expect(isValidBarcode("036000291452")).toBe(true); // UPC-A
    expect(isValidBarcode("10012345678902")).toBe(true); // GTIN-14
  });

  it("rejects typos, wrong lengths and letters", () => {
    expect(isValidBarcode("4006381333932")).toBe(false);
    expect(isValidBarcode("12345")).toBe(false);
    expect(isValidBarcode("40063813339a1")).toBe(false);
    expect(isValidBarcode("")).toBe(false);
  });

  it("cleans what a person types", () => {
    expect(cleanBarcode(" 4006 3813-33931 ")).toBe("4006381333931");
  });
});

describe("productToSuggestion", () => {
  const nutriments = {
    "energy-kcal_100g": 500,
    proteins_100g: 7,
    carbohydrates_100g: 60,
    fat_100g: 25.25,
  };

  it("uses the serving size when the label has one", () => {
    const suggestion = productToSuggestion({
      product_name: "Marie biscuits",
      brands: "Britannia, Britannia Industries",
      serving_size: "4 biscuits (30 g)",
      serving_quantity: "30",
      nutriments,
    });
    expect(suggestion).toEqual({
      name: "Britannia Marie biscuits",
      portion: "4 biscuits (30 g)",
      calories: 150,
      proteinG: 2.1,
      carbsG: 18,
      fatG: 7.6,
      confidence: null,
    });
  });

  it("falls back to 100 g", () => {
    const suggestion = productToSuggestion({ product_name: "Oats", nutriments });
    expect(suggestion).toMatchObject({ name: "Oats", portion: "100 g", calories: 500, fatG: 25.3 });
  });

  it("converts kilojoules when kcal is missing", () => {
    const suggestion = productToSuggestion({
      product_name: "Juice",
      nutriments: { "energy-kj_100g": 184.1 },
    });
    expect(suggestion?.calories).toBe(44);
    expect(suggestion?.proteinG).toBe(0);
  });

  it("does not repeat a brand already in the name", () => {
    const suggestion = productToSuggestion({
      product_name: "Amul Butter",
      brands: "Amul",
      nutriments,
    });
    expect(suggestion?.name).toBe("Amul Butter");
  });

  it("names unnamed products and gives up without calories", () => {
    expect(productToSuggestion({ nutriments })?.name).toBe("Scanned product");
    expect(productToSuggestion({ product_name: "Water", nutriments: {} })).toBeNull();
    expect(productToSuggestion({ product_name: "Mystery" })).toBeNull();
  });

  it("ignores absurd serving sizes", () => {
    const suggestion = productToSuggestion({
      product_name: "Rice",
      serving_quantity: 50000,
      nutriments,
    });
    expect(suggestion?.portion).toBe("100 g");
  });
});
