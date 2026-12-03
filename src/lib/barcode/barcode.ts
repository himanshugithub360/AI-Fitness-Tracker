import type { Suggestion } from "@/lib/food-review/review";

/** Strips spaces and dashes a person might type. */
export function cleanBarcode(input: string): string {
  return input.replace(/[\s-]/g, "");
}

/**
 * True for a real product barcode: EAN-8, UPC-A (12), EAN-13 or GTIN-14, with a correct
 * check digit. Catches most typos before we ask the food database.
 */
export function isValidBarcode(code: string): boolean {
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return false;
  const digits = code.split("").map(Number);
  const check = digits.pop()!;
  // From the right, digits alternate between weight 3 and weight 1.
  const sum = digits
    .reverse()
    .reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** The fields we read from an Open Food Facts product. */
export type OffProduct = {
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  quantity?: string;
  nutriments?: Record<string, number | string | undefined>;
};

export const OFF_FIELDS = [
  "product_name",
  "product_name_en",
  "brands",
  "serving_size",
  "serving_quantity",
  "quantity",
  "nutriments",
].join(",");

const num = (value: unknown): number | null => {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;
};
const round1 = (value: number) => Math.round(value * 10) / 10;

/** kcal per 100 g, from kcal or (failing that) kJ. */
function kcalPer100(n: Record<string, unknown>): number | null {
  const kcal = num(n["energy-kcal_100g"]);
  if (kcal !== null) return kcal;
  const kj = num(n["energy-kj_100g"]) ?? num(n["energy_100g"]);
  return kj === null ? null : kj / 4.184;
}

/**
 * Turns a product into one suggestion for the review screen: one serving when the label
 * gives a serving size, otherwise 100 g. Returns null when there are no calories at all.
 */
export function productToSuggestion(product: OffProduct): Suggestion | null {
  const n = (product.nutriments ?? {}) as Record<string, unknown>;
  const per100 = kcalPer100(n);
  if (per100 === null) return null;

  const servingGrams = num(product.serving_quantity);
  const useServing = servingGrams !== null && servingGrams > 0 && servingGrams <= 2000;
  const factor = useServing ? servingGrams / 100 : 1;

  const macro = (key: string) => round1((num(n[`${key}_100g`]) ?? 0) * factor);

  const title = (product.product_name_en || product.product_name || "").trim();
  const brand = (product.brands ?? "").split(",")[0]?.trim() ?? "";
  // "Amul" + "Amul Butter" reads as "Amul Butter", not "Amul Amul Butter".
  const brandInTitle = brand && title.toLowerCase().includes(brand.toLowerCase());
  const name =
    (brandInTitle ? title : [brand, title].filter(Boolean).join(" ")).slice(0, 200) ||
    "Scanned product";

  return {
    name,
    portion: useServing
      ? (product.serving_size?.trim() || `${servingGrams} g`).slice(0, 80)
      : "100 g",
    calories: Math.round(per100 * factor),
    proteinG: macro("proteins"),
    carbsG: macro("carbohydrates"),
    fatG: macro("fat"),
    // Label data, not an AI guess.
    confidence: null,
  };
}
