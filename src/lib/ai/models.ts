import type { AiTask, ModelRef } from "./types";

/**
 * The models APEX uses. Override any of them with an environment variable (for example
 * AI_MODEL_GEMINI_PRO) without touching code.
 *
 * The defaults were chosen by testing against free-tier keys, so the app works out of
 * the box. Last checked 2026-12-03, with a food photo:
 * - Mistral: mistral-large-4 is no longer in the free tier, and mistral-small-latest and
 *   mistral-medium-latest are rate limited to nothing. The ministral models work, and
 *   ministral-14b-latest reads photos in about 1.5 s, so it is the "large" default too.
 * - Gemini: gemini-3.5-flash, gemini-3.6-flash and gemini-flash-latest timed out or
 *   reported "high demand", and the 2.5 models are closed to new accounts.
 *   gemini-3-flash-preview read the photo in about 6 s and gemini-3.5-flash-lite in
 *   about 2 s. Pinned names do get retired eventually: if a call starts failing with
 *   "no longer available", set the variable below.
 *
 * On paid plans, upgrade with environment variables only:
 *   AI_MODEL_MISTRAL_LARGE=mistral-large-latest
 *   AI_MODEL_MISTRAL_MEDIUM=mistral-medium-latest
 *   AI_MODEL_GEMINI_PRO=gemini-pro-latest
 */
export const MODELS = {
  mistralLarge: {
    provider: "mistral",
    model: process.env.AI_MODEL_MISTRAL_LARGE ?? "ministral-14b-latest",
  },
  // Mid-size, with image input. Used for second opinions on food photos.
  mistralMedium: {
    provider: "mistral",
    model: process.env.AI_MODEL_MISTRAL_MEDIUM ?? "ministral-14b-latest",
  },
  // Small and cheap, for short jobs.
  mistralSmall: {
    provider: "mistral",
    model: process.env.AI_MODEL_MISTRAL_SMALL ?? "ministral-8b-latest",
  },
  // The stronger Gemini model: chat, plans, reports and reading food photos.
  geminiPro: {
    provider: "gemini",
    model: process.env.AI_MODEL_GEMINI_PRO ?? "gemini-3-flash-preview",
  },
  // Fast and cheap.
  geminiFlash: {
    provider: "gemini",
    model: process.env.AI_MODEL_GEMINI_FLASH ?? "gemini-3.5-flash-lite",
  },
} as const satisfies Record<string, ModelRef>;

/**
 * Which model answers each task, in order. The first entry is tried first and the
 * rest are fallbacks. Every task has one Mistral and one Gemini model, so a single
 * provider outage never takes a feature down.
 */
export const TASK_ROUTES: Record<AiTask, ModelRef[]> = {
  // Conversation, tool use and structured replies.
  chat: [MODELS.mistralLarge, MODELS.geminiPro],
  // Weekly workout and meal plans as structured JSON.
  plan: [MODELS.mistralLarge, MODELS.geminiPro],
  // Reading a food photo. Gemini first, a Mistral vision model as backup.
  "food-vision": [MODELS.geminiPro, MODELS.mistralMedium],
  // Second opinion on calories and macros from the first reading.
  "food-verify": [MODELS.mistralMedium, MODELS.geminiFlash],
  // Turning a spoken or typed log ("2 roti and dal, walked 30 min") into entries.
  "food-text": [MODELS.mistralLarge, MODELS.geminiFlash],
  // Long-context weekly report over a month of logs.
  "insight-report": [MODELS.geminiPro, MODELS.mistralLarge],
  // Cheap, fast jobs: labels, tips, short rewrites.
  quick: [MODELS.mistralSmall, MODELS.geminiFlash],
};

/** The cheapest model of each provider, used for connectivity checks. */
export const PROBE_TARGETS: ModelRef[] = [MODELS.mistralSmall, MODELS.geminiFlash];
