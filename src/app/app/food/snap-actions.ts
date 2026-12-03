"use server";

import { z } from "zod";
import { AiRateLimitError, getGateway } from "@/lib/ai";
import { requireUser } from "@/lib/auth/session";
import { analyzeFoodPhoto } from "@/lib/food-snap/analyze";
import { SNAP_MAX_BYTES, sniffImageType } from "@/lib/food-snap/image";
import type { SnapResult } from "@/lib/food-snap/schema";

export type SnapState =
  | { status: "idle" }
  | {
      status: "ok";
      result: SnapResult;
      provider: "mistral" | "gemini";
      latencyMs: number;
      verified: boolean;
    }
  | { status: "error"; message: string };

const noteSchema = z.string().trim().max(200).optional();

/**
 * Reads a meal photo with AI. The photo is only held in memory for this request: it is
 * never stored.
 */
export async function snapFood(formData: FormData): Promise<SnapState> {
  const user = await requireUser();

  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) {
    return { status: "error", message: "Choose a photo of your meal first." };
  }
  if (photo.size > SNAP_MAX_BYTES) {
    return { status: "error", message: "That photo is too large. Try another one." };
  }

  const image = new Uint8Array(await photo.arrayBuffer());
  const mediaType = sniffImageType(image);
  if (!mediaType) {
    return { status: "error", message: "Use a JPEG, PNG or WebP photo." };
  }

  const rawNote = formData.get("note");
  const note = noteSchema.safeParse(typeof rawNote === "string" ? rawNote : undefined);

  try {
    const analysis = await analyzeFoodPhoto(getGateway(), {
      userId: user.id,
      image,
      mediaType,
      note: note.success ? note.data : undefined,
    });

    if (!analysis.result.isFood) {
      return {
        status: "error",
        message: "We could not find any food in that photo. Try a clearer, closer shot.",
      };
    }
    return {
      status: "ok",
      result: analysis.result,
      provider: analysis.provider,
      latencyMs: analysis.latencyMs,
      verified: analysis.verified,
    };
  } catch (error) {
    if (error instanceof AiRateLimitError) {
      return {
        status: "error",
        message: error.task
          ? `You have used today's ${error.limit} photo scans. Add food by hand, or try again tomorrow.`
          : "You have reached today's AI limit. Try again tomorrow.",
      };
    }
    console.error("[food-snap] failed:", error instanceof Error ? error.message : error);
    return {
      status: "error",
      message:
        "The AI could not read your photo right now. Try again in a minute, or add it by hand.",
    };
  }
}
