"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type CoachActionResult = { ok: true } | { ok: false; error: string };

/** Deletes the whole conversation. What the coach remembers is kept. */
export async function clearCoachChat(): Promise<CoachActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("coach_messages").delete().eq("user_id", user.id);
  if (error) {
    console.error("[coach] clear failed:", error.message);
    return { ok: false, error: "Could not clear the chat. Try again." };
  }
  revalidatePath("/app/coach");
  return { ok: true };
}

/** Deletes one thing the coach remembers. */
export async function forgetMemory(id: unknown): Promise<CoachActionResult> {
  await requireUser();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "Unknown memory." };

  const supabase = await createClient();
  const { error } = await supabase.from("coach_memories").delete().eq("id", parsed.data);
  if (error) {
    console.error("[coach] forget failed:", error.message);
    return { ok: false, error: "Could not delete that. Try again." };
  }
  revalidatePath("/app/coach");
  return { ok: true };
}
