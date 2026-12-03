import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { createGateway } from "@/lib/ai/gateway";
import type { ModelRef, UsageStore } from "@/lib/ai/types";
import { analyzeFoodPhoto } from "./analyze";
import { fitWithin, sniffImageType } from "./image";
import { snapUserText, verifyUserText } from "./prompt";
import {
  caloriesFromMacros,
  confidenceLevel,
  normalizeSnap,
  sumSnapItems,
  type SnapReply,
} from "./schema";

const roti = {
  name: "Roti",
  portion: "2 rotis",
  grams: 80,
  calories: 240,
  proteinG: 8,
  carbsG: 44,
  fatG: 4,
  confidence: 0.9,
};
const dal = {
  name: "Dal tadka",
  portion: "1 bowl",
  grams: 200,
  calories: 230,
  proteinG: 12,
  carbsG: 30,
  fatG: 7,
  confidence: 0.85,
};

const reply = (items: SnapReply["items"], isFood = true, notes = ""): SnapReply => ({
  isFood,
  items,
  notes,
});

describe("normalizeSnap", () => {
  it("keeps clean items and adds up the totals", () => {
    const result = normalizeSnap(reply([roti, dal]));
    expect(result.isFood).toBe(true);
    expect(result.items).toHaveLength(2);
    expect(result.totals).toEqual({ calories: 470, proteinG: 20, carbsG: 74, fatG: 11 });
    expect(result.needsReview).toBe(false);
    expect(result.items[0].level).toBe("high");
  });

  it("rounds and clamps impossible numbers", () => {
    const [item] = normalizeSnap(
      reply([{ ...roti, calories: 9999.7, grams: -5, proteinG: 2.345, fatG: Number.NaN }]),
    ).items;
    expect(item.calories).toBe(5000);
    expect(item.grams).toBe(0);
    expect(item.proteinG).toBe(2.3);
    expect(item.fatG).toBe(0);
  });

  it("reads a confidence of 85 as 0.85", () => {
    const [item] = normalizeSnap(reply([{ ...roti, confidence: 85 }])).items;
    expect(item.confidence).toBe(0.85);
    expect(item.level).toBe("high");
  });

  it("drops nameless and empty items, and caps the list", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ ...roti, name: `Item ${i}` }));
    expect(normalizeSnap(reply(many)).items).toHaveLength(12);
    const result = normalizeSnap(
      reply([
        { ...roti, name: "   " },
        { ...dal, calories: 0, grams: 0 },
      ]),
    );
    expect(result.items).toHaveLength(0);
    expect(result.isFood).toBe(false);
  });

  it("fills a missing portion and trims long names", () => {
    const [item] = normalizeSnap(reply([{ ...dal, portion: "", name: "x".repeat(300) }])).items;
    expect(item.portion).toBe("200 g");
    expect(item.name).toHaveLength(200);
  });

  it("flags low confidence and macros that do not match the calories", () => {
    const result = normalizeSnap(
      reply([
        { ...roti, confidence: 0.3 },
        { ...dal, calories: 900 },
      ]),
    );
    expect(result.needsReview).toBe(true);
    expect(result.items[0].level).toBe("low");
    expect(result.items[0].macroMismatch).toBe(false);
    expect(result.items[1].macroMismatch).toBe(true);
  });

  it("treats a reply with no items as not food", () => {
    expect(normalizeSnap(reply([], true)).isFood).toBe(false);
    expect(normalizeSnap(reply([roti], false)).isFood).toBe(false);
  });
});

describe("helpers", () => {
  it("rates confidence", () => {
    expect(confidenceLevel(0.95)).toBe("high");
    expect(confidenceLevel(0.6)).toBe("medium");
    expect(confidenceLevel(0.2)).toBe("low");
  });

  it("computes calories from macros", () => {
    expect(caloriesFromMacros(10, 20, 5)).toBe(165);
  });

  it("sums items", () => {
    expect(sumSnapItems([])).toEqual({ calories: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });

  it("fits images inside the maximum side without enlarging", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1024, height: 768 });
    expect(fitWithin(3000, 4000, 768)).toEqual({ width: 576, height: 768 });
    expect(fitWithin(500, 300)).toEqual({ width: 500, height: 300 });
    expect(fitWithin(0, 300)).toEqual({ width: 0, height: 0 });
  });

  it("recognises real image bytes and rejects others", () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "image/png",
    );
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    expect(sniffImageType(webp)).toBe("image/webp");
    expect(sniffImageType(new TextEncoder().encode("hello world"))).toBeNull();
  });

  it("includes the person's note in the prompt", () => {
    expect(snapUserText()).toBe("Analyse this meal photo.");
    expect(snapUserText("  cooked   in ghee ")).toContain('"cooked in ghee"');
    const text = verifyUserText(normalizeSnap(reply([roti])));
    expect(text).toContain('"name":"Roti"');
  });
});

// The analysis flow, with fake models in place of Gemini and Mistral.
const VISION: ModelRef = { provider: "gemini", model: "vision" };
const VERIFY: ModelRef = { provider: "mistral", model: "verify" };

function answer(value: SnapReply) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(value) }],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 100, noCache: 100, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 50, text: 50, reasoning: undefined },
      },
      warnings: [],
    }),
  });
}

function broken() {
  return new MockLanguageModelV4({
    doGenerate: async () => {
      throw new Error("down");
    },
  });
}

function gatewayWith(models: Record<string, MockLanguageModelV4>, photosUsed = 0) {
  const usage: UsageStore = {
    countSuccessesSince: vi.fn(async (_user, _since, task?: string) =>
      task === "food-vision" ? photosUsed : 0,
    ),
    record: vi.fn(async () => {}),
  };
  const route = [VISION];
  return createGateway({
    usage,
    resolveModel: (ref) => models[ref.model],
    routes: {
      chat: route,
      plan: route,
      quick: route,
      "insight-report": route,
      "food-text": route,
      "food-vision": [VISION],
      "food-verify": [VERIFY],
    },
    taskLimits: { "food-vision": 20 },
  });
}

const photo = {
  userId: "user-1",
  image: new Uint8Array([0xff, 0xd8, 0xff]),
  mediaType: "image/jpeg" as const,
};

describe("analyzeFoodPhoto", () => {
  it("returns a confident first reading without a second opinion", async () => {
    const verify = answer(reply([dal]));
    const gateway = gatewayWith({ vision: answer(reply([roti, dal])), verify });
    const analysis = await analyzeFoodPhoto(gateway, photo);
    expect(analysis.verified).toBe(false);
    expect(analysis.provider).toBe("gemini");
    expect(analysis.result.totals.calories).toBe(470);
    expect(verify.doGenerateCalls).toHaveLength(0);
  });

  it("sends the photo to the model", async () => {
    const vision = answer(reply([roti]));
    await analyzeFoodPhoto(gatewayWith({ vision, verify: answer(reply([])) }), photo);
    const content = vision.doGenerateCalls[0].prompt.at(-1)?.content as { type: string }[];
    expect(content.map((part) => part.type)).toEqual(["text", "file"]);
  });

  it("asks a second model when unsure, and uses its answer", async () => {
    const gateway = gatewayWith({
      vision: answer(reply([{ ...roti, confidence: 0.3 }])),
      verify: answer(reply([{ ...roti, name: "Phulka", confidence: 0.8 }])),
    });
    const analysis = await analyzeFoodPhoto(gateway, photo);
    expect(analysis.verified).toBe(true);
    expect(analysis.provider).toBe("mistral");
    expect(analysis.result.items[0].name).toBe("Phulka");
  });

  it("keeps the first reading when the second opinion fails", async () => {
    const gateway = gatewayWith({
      vision: answer(reply([{ ...roti, confidence: 0.3 }])),
      verify: broken(),
    });
    const analysis = await analyzeFoodPhoto(gateway, photo);
    expect(analysis.verified).toBe(false);
    expect(analysis.result.items[0].name).toBe("Roti");
  });

  it("reports a photo with no food", async () => {
    const gateway = gatewayWith({ vision: answer(reply([], false)), verify: broken() });
    const analysis = await analyzeFoodPhoto(gateway, photo);
    expect(analysis.result.isFood).toBe(false);
  });

  it("stops at the daily photo limit", async () => {
    const gateway = gatewayWith({ vision: answer(reply([roti])), verify: broken() }, 20);
    await expect(analyzeFoodPhoto(gateway, photo)).rejects.toMatchObject({
      name: "AiRateLimitError",
      task: "food-vision",
      limit: 20,
    });
  });
});
