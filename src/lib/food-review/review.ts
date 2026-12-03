import { z } from "zod";
import { isValidDay } from "@/lib/dates/tz";
import { MEAL_TYPES } from "@/lib/food/meals";
import { confidenceLevel, type ConfidenceLevel } from "@/lib/food-snap/schema";

/**
 * The review step shared by photo, voice and barcode logging: every AI suggestion is an
 * editable card, and nothing is saved until the person taps save.
 */

export const REVIEW_SOURCES = ["photo", "voice", "barcode", "coach"] as const;
export type ReviewSource = (typeof REVIEW_SOURCES)[number];

/** What a suggestion looks like before review. */
export type Suggestion = {
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  confidence?: number | null;
  macroMismatch?: boolean;
};

/**
 * One card. The numbers are strings so a half-typed "12." is not lost, and `factor`
 * scales the portion: 2 means twice what was suggested.
 */
export type ReviewItem = {
  key: string;
  name: string;
  portion: string;
  factor: number;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  confidence: number | null;
  level: ConfidenceLevel | null;
  macroMismatch: boolean;
};

export const NUMBER_FIELDS = ["calories", "proteinG", "carbsG", "fatG"] as const;
export type NumberField = (typeof NUMBER_FIELDS)[number];

export const MIN_FACTOR = 0.25;
export const MAX_FACTOR = 5;
export const FACTOR_STEP = 0.25;
export const MAX_REVIEW_ITEMS = 12;

const round1 = (value: number) => Math.round(value * 10) / 10;

/** "12.50" → "12.5", 240 → "240". */
export function formatAmount(value: number, field: NumberField): string {
  if (!Number.isFinite(value) || value <= 0) return field === "calories" ? "0" : "";
  return String(field === "calories" ? Math.round(value) : round1(value));
}

/** A typed amount, or NaN when it is not a number. An empty macro box means zero. */
export function parseAmount(text: string, field: NumberField): number {
  const clean = text.trim().replace(",", ".");
  if (clean === "") return field === "calories" ? Number.NaN : 0;
  const value = Number(clean);
  return Number.isFinite(value) ? value : Number.NaN;
}

export function toReviewItems(suggestions: Suggestion[], prefix = "item"): ReviewItem[] {
  return suggestions.slice(0, MAX_REVIEW_ITEMS).map((s, index) => {
    const confidence =
      typeof s.confidence === "number" && Number.isFinite(s.confidence) ? s.confidence : null;
    return {
      key: `${prefix}-${index}`,
      name: s.name,
      portion: s.portion,
      factor: 1,
      calories: formatAmount(s.calories, "calories"),
      proteinG: formatAmount(s.proteinG, "proteinG"),
      carbsG: formatAmount(s.carbsG, "carbsG"),
      fatG: formatAmount(s.fatG, "fatG"),
      confidence,
      level: confidence === null ? null : confidenceLevel(confidence),
      macroMismatch: Boolean(s.macroMismatch),
    };
  });
}

/** Changes the portion and scales every number with it. Unreadable numbers stay as typed. */
export function rescale(item: ReviewItem, factor: number): ReviewItem {
  const next = Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, Math.round(factor * 4) / 4));
  if (next === item.factor) return item;
  const ratio = next / item.factor;
  const scaled = { ...item, factor: next };
  for (const field of NUMBER_FIELDS) {
    const value = parseAmount(item[field], field);
    if (Number.isFinite(value)) scaled[field] = formatAmount(value * ratio, field);
  }
  return scaled;
}

/** "2 rotis", or "1.5 × 2 rotis" after scaling. */
export function portionLabel(item: Pick<ReviewItem, "portion" | "factor">): string {
  if (item.factor === 1) return item.portion;
  return `${item.factor} × ${item.portion}`;
}

export type ReviewTotals = { calories: number; proteinG: number; carbsG: number; fatG: number };

export function reviewTotals(items: ReviewItem[]): ReviewTotals {
  const sum = (field: NumberField) =>
    items.reduce((total, item) => {
      const value = parseAmount(item[field], field);
      return total + (Number.isFinite(value) && value > 0 ? value : 0);
    }, 0);
  return {
    calories: Math.round(sum("calories")),
    proteinG: round1(sum("proteinG")),
    carbsG: round1(sum("carbsG")),
    fatG: round1(sum("fatG")),
  };
}

const amount = (label: string, max: number) =>
  z
    .number(`${label} must be a number.`)
    .min(0, `${label} cannot be negative.`)
    .max(max, `${label} looks too high.`);

export const saveItemsSchema = z.object({
  day: z.string().refine(isValidDay, "Pick a real day."),
  meal: z.enum(MEAL_TYPES, "Choose a meal."),
  source: z.enum(REVIEW_SOURCES),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Every item needs a name.").max(200, "Use a shorter name."),
        calories: amount("Calories", 10000),
        proteinG: amount("Protein", 1000),
        carbsG: amount("Carbs", 1000),
        fatG: amount("Fat", 1000),
        confidence: z.number().min(0).max(1).nullable(),
      }),
    )
    .min(1, "Keep at least one item.")
    .max(MAX_REVIEW_ITEMS, `Save at most ${MAX_REVIEW_ITEMS} items at a time.`),
});

export type SaveItemsInput = z.infer<typeof saveItemsSchema>;

/**
 * Turns the cards into what the server saves, or explains the first problem.
 * Checked again on the server: this is only for a fast, friendly message.
 */
export function toSaveItems(
  items: ReviewItem[],
): { ok: true; items: SaveItemsInput["items"] } | { ok: false; error: string } {
  if (items.length === 0) return { ok: false, error: "Keep at least one item." };
  const out: SaveItemsInput["items"] = [];
  for (const item of items) {
    const name = item.name.trim();
    if (!name) return { ok: false, error: "Every item needs a name." };
    const values = Object.fromEntries(
      NUMBER_FIELDS.map((field) => [field, parseAmount(item[field], field)]),
    ) as Record<NumberField, number>;
    if (!Number.isFinite(values.calories)) {
      return { ok: false, error: `Enter the calories for ${name}.` };
    }
    for (const field of NUMBER_FIELDS) {
      if (!Number.isFinite(values[field]) || values[field] < 0) {
        return { ok: false, error: `Check the numbers for ${name}.` };
      }
    }
    const portion = item.portion.trim() ? portionLabel(item) : "";
    out.push({
      // "Roti, 2 rotis": the log keeps the amount as well as the dish.
      name: (portion && !name.toLowerCase().includes(portion.toLowerCase())
        ? `${name}, ${portion}`
        : name
      ).slice(0, 200),
      calories: Math.round(values.calories),
      proteinG: round1(values.proteinG),
      carbsG: round1(values.carbsG),
      fatG: round1(values.fatG),
      confidence: item.confidence,
    });
  }
  return { ok: true, items: out };
}
