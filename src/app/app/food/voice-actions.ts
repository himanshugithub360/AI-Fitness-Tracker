"use server";

import { AiRateLimitError, getGateway } from "@/lib/ai";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeVoice,
  spokenTextSchema,
  VOICE_SYSTEM_PROMPT,
  voiceReplySchema,
  type VoiceResult,
} from "@/lib/voice/parse";

export type VoiceState =
  | { status: "ok"; result: VoiceResult; provider: "mistral" | "gemini"; latencyMs: number }
  | { status: "error"; message: string };

/**
 * Turns what the person said ("2 roti, dal and a glass of milk, then I walked 30 minutes")
 * into foods and activities to review. Only the text is sent to the AI, never audio.
 */
export async function parseSpokenLog(text: unknown): Promise<VoiceState> {
  const user = await requireUser();

  const parsed = spokenTextSchema.safeParse(typeof text === "string" ? text : "");
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Try again." };
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("weight_kg")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const answer = await getGateway().generateObject({
      task: "food-text",
      userId: user.id,
      system: VOICE_SYSTEM_PROMPT,
      input: { prompt: `What the person said: "${parsed.data}"` },
      schema: voiceReplySchema,
      temperature: 0.2,
      maxOutputTokens: 2000,
      timeoutMs: 25_000,
    });
    const result = normalizeVoice(answer.data, Number(profile?.weight_kg) || null);
    if (result.foods.length === 0 && result.activities.length === 0) {
      return {
        status: "error",
        message: "We could not find any food or activity in that. Try saying it another way.",
      };
    }
    return { status: "ok", result, provider: answer.provider, latencyMs: answer.latencyMs };
  } catch (error) {
    if (error instanceof AiRateLimitError) {
      return {
        status: "error",
        message: error.task
          ? `You have used today's ${error.limit} voice logs. Add food by hand, or try again tomorrow.`
          : "You have reached today's AI limit. Try again tomorrow.",
      };
    }
    console.error("[voice] failed:", error instanceof Error ? error.message : error);
    return {
      status: "error",
      message: "The AI could not understand that right now. Try again in a minute.",
    };
  }
}
