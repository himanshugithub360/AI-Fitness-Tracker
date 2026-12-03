/**
 * A small accuracy check against the real AI models. It costs a few free-tier calls, so it
 * is not part of `npm test`. Run it with: npm run test:ai
 *
 * Each case is something a person might say, with a calorie range a nutritionist would
 * accept for it (from IFCT 2017 and USDA values for typical Indian home portions). The check
 * passes when the model's estimate lands inside the range.
 */
import { describe, expect, it } from "vitest";
import { createGateway } from "./gateway";
import { createModelResolver } from "./providers";
import type { UsageStore } from "./types";
import { normalizeVoice, VOICE_SYSTEM_PROMPT, voiceReplySchema } from "@/lib/voice/parse";

type FoodCase = { said: string; min: number; max: number };

const FOODS: FoodCase[] = [
  { said: "2 roti", min: 160, max: 300 },
  { said: "1 katori dal tadka", min: 120, max: 280 },
  { said: "1 cup chai with sugar", min: 40, max: 150 },
  { said: "2 boiled eggs", min: 120, max: 190 },
  { said: "1 plate chicken biryani", min: 400, max: 950 },
  { said: "1 bowl of plain curd", min: 60, max: 200 },
  { said: "1 banana", min: 70, max: 135 },
  { said: "1 masala dosa", min: 250, max: 550 },
];

const noLimits: UsageStore = {
  countSuccessesSince: async () => 0,
  record: async () => {},
};

const gateway = createGateway({ resolveModel: createModelResolver(), usage: noLimits });
const hasKeys = Boolean(process.env.MISTRAL_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY);

async function read(said: string, weightKg = 70) {
  const answer = await gateway.generateObject({
    task: "food-text",
    userId: "accuracy-check",
    system: VOICE_SYSTEM_PROMPT,
    input: { prompt: `What the person said: "${said}"` },
    schema: voiceReplySchema,
    temperature: 0.2,
    maxOutputTokens: 2000,
    timeoutMs: 30_000,
  });
  return { result: normalizeVoice(answer.data, weightKg), model: answer.model };
}

describe.skipIf(!hasKeys)("AI accuracy (live)", () => {
  const results: string[] = [];

  it.each(FOODS)(
    "estimates '$said' within $min-$max kcal",
    async ({ said, min, max }) => {
      const { result, model } = await read(said);
      const calories = result.foods.reduce((sum, food) => sum + food.calories, 0);
      results.push(
        `${said.padEnd(26)} ${String(calories).padStart(5)} kcal  [${min}-${max}]  ${model}`,
      );
      expect(result.foods.length).toBeGreaterThan(0);
      expect(calories).toBeGreaterThanOrEqual(min);
      expect(calories).toBeLessThanOrEqual(max);
    },
    60_000,
  );

  it("reads a Hinglish day with food and exercise", async () => {
    const { result } = await read("subah 2 idli sambar, phir 40 minute cycling ki", 70);
    expect(result.foods.length).toBeGreaterThan(0);
    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].minutes).toBe(40);
    // Moderate cycling is about 6-8 MET: 280-375 kcal for 40 minutes at 70 kg.
    expect(result.activities[0].calories).toBeGreaterThan(150);
    expect(result.activities[0].calories).toBeLessThan(500);
    console.log(`\n${results.join("\n")}\n`);
  }, 60_000);
});
