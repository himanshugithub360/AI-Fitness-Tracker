import type { Gateway } from "@/lib/ai/gateway";
import type { ProviderId } from "@/lib/ai/types";
import type { SnapImageType } from "./image";
import { SNAP_SYSTEM_PROMPT, snapUserText, verifyUserText } from "./prompt";
import { normalizeSnap, snapReplySchema, type SnapResult } from "./schema";

export type SnapAnalysis = {
  result: SnapResult;
  provider: ProviderId;
  model: string;
  latencyMs: number;
  /** True when a second model checked an unsure first reading. */
  verified: boolean;
};

type AnalyzeInput = {
  userId: string;
  image: Uint8Array;
  mediaType: SnapImageType;
  note?: string;
};

// A slow model should hand over to the backup, not keep the person waiting.
const VISION_TIMEOUT_MS = 25_000;

function photoMessage(text: string, image: Uint8Array, mediaType: SnapImageType) {
  return [
    {
      role: "user" as const,
      content: [
        { type: "text" as const, text },
        { type: "file" as const, data: image, mediaType },
      ],
    },
  ];
}

/**
 * Reads a meal photo into dishes with portions, calories and macros.
 * When the first reading is unsure about something, a second model checks it. If that
 * check fails, the first reading is still returned: a second opinion is a bonus.
 * Throws the gateway's errors (limit reached, every provider failed).
 */
export async function analyzeFoodPhoto(
  gateway: Gateway,
  { userId, image, mediaType, note }: AnalyzeInput,
): Promise<SnapAnalysis> {
  const first = await gateway.generateObject({
    task: "food-vision",
    userId,
    system: SNAP_SYSTEM_PROMPT,
    input: { messages: photoMessage(snapUserText(note), image, mediaType) },
    schema: snapReplySchema,
    temperature: 0.2,
    maxOutputTokens: 2000,
    timeoutMs: VISION_TIMEOUT_MS,
  });

  const firstResult = normalizeSnap(first.data);
  const base = {
    provider: first.provider,
    model: first.model,
    latencyMs: first.latencyMs,
  };
  if (!firstResult.isFood || !firstResult.needsReview) {
    return { ...base, result: firstResult, verified: false };
  }

  try {
    const second = await gateway.generateObject({
      task: "food-verify",
      userId,
      system: SNAP_SYSTEM_PROMPT,
      input: { messages: photoMessage(verifyUserText(firstResult, note), image, mediaType) },
      schema: snapReplySchema,
      temperature: 0.2,
      maxOutputTokens: 2000,
      timeoutMs: VISION_TIMEOUT_MS,
    });
    const checked = normalizeSnap(second.data);
    // A check that finds nothing is more likely a bad answer than an empty plate.
    if (!checked.isFood) return { ...base, result: firstResult, verified: false };
    return {
      result: checked,
      provider: second.provider,
      model: second.model,
      latencyMs: first.latencyMs + second.latencyMs,
      verified: true,
    };
  } catch (error) {
    console.warn(
      "[food-snap] second opinion failed, keeping the first reading:",
      error instanceof Error ? error.message.slice(0, 200) : error,
    );
    return { ...base, result: firstResult, verified: false };
  }
}
