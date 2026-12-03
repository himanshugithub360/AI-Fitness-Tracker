import { z } from "zod";

/**
 * What we ask the vision model for. Kept loose on purpose (no min or max): a model that
 * returns 1.2 for a confidence should not fail the whole scan. normalizeSnap() cleans
 * the numbers afterwards.
 */
export const snapReplySchema = z.object({
  isFood: z.boolean().describe("False when the photo shows no food or drink at all."),
  items: z
    .array(
      z.object({
        name: z.string().describe("Short dish name, for example 'Dal tadka' or 'Butter roti'."),
        portion: z.string().describe("The amount in everyday words, for example '2 rotis'."),
        grams: z.number().describe("Estimated weight of the portion shown, in grams."),
        calories: z.number().describe("Kilocalories for the portion shown, not per 100 g."),
        proteinG: z.number().describe("Protein in grams for the portion shown."),
        carbsG: z.number().describe("Carbohydrates in grams for the portion shown."),
        fatG: z.number().describe("Fat in grams for the portion shown."),
        confidence: z
          .number()
          .describe("How sure you are of both the dish and the portion, from 0 to 1."),
      }),
    )
    .describe("One entry per distinct food or drink. Empty when isFood is false."),
  notes: z.string().describe("One short sentence about anything uncertain, or an empty string."),
});

export type SnapReply = z.infer<typeof snapReplySchema>;

export type ConfidenceLevel = "high" | "medium" | "low";

export type SnapItem = {
  name: string;
  portion: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  confidence: number;
  level: ConfidenceLevel;
  /** True when the macros do not add up to the calories, so the numbers need a look. */
  macroMismatch: boolean;
};

export type SnapTotals = { calories: number; proteinG: number; carbsG: number; fatG: number };

export type SnapResult = {
  isFood: boolean;
  items: SnapItem[];
  totals: SnapTotals;
  notes: string;
  /** True when at least one item is low confidence. */
  needsReview: boolean;
};

export const MAX_ITEMS = 12;
/** Below this, an item is "low" and a second model is asked to check the reading. */
export const LOW_CONFIDENCE = 0.55;
const HIGH_CONFIDENCE = 0.8;

const finite = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

export function confidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= HIGH_CONFIDENCE) return "high";
  if (confidence >= LOW_CONFIDENCE) return "medium";
  return "low";
}

/** Models sometimes answer 85 instead of 0.85. */
function toConfidence(value: unknown): number {
  let n = finite(value);
  if (n > 1 && n <= 100) n /= 100;
  return round1(clamp(n, 0, 1) * 10) / 10;
}

/** Calories implied by the macros (4 kcal per gram of protein and carbs, 9 per gram of fat). */
export function caloriesFromMacros(proteinG: number, carbsG: number, fatG: number): number {
  return proteinG * 4 + carbsG * 4 + fatG * 9;
}

function macrosDisagree(item: Pick<SnapItem, "calories" | "proteinG" | "carbsG" | "fatG">) {
  const fromMacros = caloriesFromMacros(item.proteinG, item.carbsG, item.fatG);
  if (item.calories < 50 || fromMacros === 0) return false;
  return Math.abs(fromMacros - item.calories) / item.calories > 0.35;
}

export function sumSnapItems(items: Pick<SnapItem, keyof SnapTotals>[]): SnapTotals {
  const totals = items.reduce(
    (sum, item) => ({
      calories: sum.calories + item.calories,
      proteinG: sum.proteinG + item.proteinG,
      carbsG: sum.carbsG + item.carbsG,
      fatG: sum.fatG + item.fatG,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
  return {
    calories: Math.round(totals.calories),
    proteinG: round1(totals.proteinG),
    carbsG: round1(totals.carbsG),
    fatG: round1(totals.fatG),
  };
}

/** Turns a model's reply into safe, rounded numbers the app can show and save. */
export function normalizeSnap(reply: SnapReply): SnapResult {
  const items: SnapItem[] = [];

  for (const raw of reply.items ?? []) {
    const name = String(raw.name ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    if (!name) continue;

    const calories = Math.round(clamp(finite(raw.calories), 0, 5000));
    const grams = Math.round(clamp(finite(raw.grams), 0, 3000));
    if (calories === 0 && grams === 0) continue;

    const item = {
      name,
      portion:
        String(raw.portion ?? "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 80) || (grams ? `${grams} g` : "1 serving"),
      grams,
      calories,
      proteinG: round1(clamp(finite(raw.proteinG), 0, 1000)),
      carbsG: round1(clamp(finite(raw.carbsG), 0, 1000)),
      fatG: round1(clamp(finite(raw.fatG), 0, 1000)),
      confidence: toConfidence(raw.confidence),
    };
    items.push({
      ...item,
      level: confidenceLevel(item.confidence),
      macroMismatch: macrosDisagree(item),
    });
    if (items.length === MAX_ITEMS) break;
  }

  return {
    isFood: Boolean(reply.isFood) && items.length > 0,
    items,
    totals: sumSnapItems(items),
    notes: String(reply.notes ?? "")
      .trim()
      .slice(0, 300),
    needsReview: items.some((item) => item.level === "low"),
  };
}
