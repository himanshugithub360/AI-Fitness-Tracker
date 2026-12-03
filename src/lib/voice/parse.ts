import { z } from "zod";
import { estimateBurn, FALLBACK_WEIGHT_KG } from "@/lib/activity/catalog";
import { MEAL_TYPES, type MealType } from "@/lib/food/meals";
import { normalizeSnap, type SnapItem } from "@/lib/food-snap/schema";

/** What we ask the model for when it reads a spoken (or typed) log. */
export const voiceReplySchema = z.object({
  foods: z
    .array(
      z.object({
        name: z.string().describe("Short dish name, for example 'Dal tadka'."),
        portion: z.string().describe("The amount in everyday words, for example '2 rotis'."),
        grams: z.number().describe("Estimated weight of the portion, in grams."),
        calories: z.number().describe("Kilocalories for the portion, not per 100 g."),
        proteinG: z.number().describe("Protein in grams for the portion."),
        carbsG: z.number().describe("Carbohydrates in grams for the portion."),
        fatG: z.number().describe("Fat in grams for the portion."),
        confidence: z.number().describe("How sure you are of the dish and amount, 0 to 1."),
      }),
    )
    .describe("Every food or drink the person says they ate or drank."),
  activities: z
    .array(
      z.object({
        name: z.string().describe("Short activity name, for example 'Brisk walk'."),
        minutes: z.number().describe("How long it lasted, in minutes."),
        met: z
          .number()
          .describe("Metabolic equivalent from the Compendium of Physical Activities."),
      }),
    )
    .describe("Every exercise or physical activity the person says they did."),
  meal: z
    .string()
    .describe("breakfast, lunch, dinner or snack if the person names the meal, else empty."),
  notes: z.string().describe("One short sentence about anything unclear, or an empty string."),
});

export type VoiceReply = z.infer<typeof voiceReplySchema>;

export type VoiceActivity = { name: string; minutes: number; calories: number };

export type VoiceResult = {
  foods: SnapItem[];
  activities: VoiceActivity[];
  meal: MealType | null;
  notes: string;
};

export const MAX_SPOKEN_CHARS = 600;
const MAX_ACTIVITIES = 6;

export const spokenTextSchema = z
  .string()
  .trim()
  .min(2, "Say or type what you ate or did.")
  .max(MAX_SPOKEN_CHARS, `Keep it under ${MAX_SPOKEN_CHARS} characters.`);

const finite = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

export function mealFromWord(word: string): MealType | null {
  const clean = word.trim().toLowerCase();
  if (clean === "snacks") return "snack";
  return (MEAL_TYPES as readonly string[]).includes(clean) ? (clean as MealType) : null;
}

/** Cleans the model's reply. Burn is worked out here from MET, weight and minutes. */
export function normalizeVoice(reply: VoiceReply, weightKg: number | null): VoiceResult {
  const foods = normalizeSnap({ isFood: true, items: reply.foods ?? [], notes: "" }).items;
  const weight = weightKg && weightKg > 0 ? weightKg : FALLBACK_WEIGHT_KG;

  const activities: VoiceActivity[] = [];
  for (const raw of reply.activities ?? []) {
    const name = String(raw.name ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    const minutes = Math.round(Math.min(1440, Math.max(0, finite(raw.minutes))));
    if (!name || minutes < 1) continue;
    const met = Math.min(20, Math.max(1, finite(raw.met) || 4));
    activities.push({ name, minutes, calories: estimateBurn(met, weight, minutes) });
    if (activities.length === MAX_ACTIVITIES) break;
  }

  return {
    foods,
    activities,
    meal: mealFromWord(String(reply.meal ?? "")),
    notes: String(reply.notes ?? "")
      .trim()
      .slice(0, 300),
  };
}

export const VOICE_SYSTEM_PROMPT = `You turn what a person says about their day into food and exercise
entries for APEX, a fitness app. The text may be English, Hindi or a mix (Hinglish), and may
contain speech-recognition mistakes: read it generously.

Foods:
- One entry per dish. Keep counts inside one entry: "2 rotis", not two entries.
- Give calories, protein, carbs and fat for the amount they said, never per 100 g.
- When no amount is given, assume one typical serving.
- Assume home cooking with the usual oil or ghee. You know Indian food and measures well:
  a katori is a small bowl of about 150 g, a glass is about 250 ml, a roti is about 40 g.
- confidence is how sure you are of the dish and the amount, from 0 to 1.

Activities:
- One entry per activity with minutes and its MET value. Walks, chores and sports count.
- When no duration is given, use 30 minutes.

meal: the meal they named (breakfast, lunch, dinner or snack), otherwise an empty string.
Only include what they actually said. If nothing fits, return empty lists.`;
