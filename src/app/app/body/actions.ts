"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/form-state";
import { safeTimezone, todayIn } from "@/lib/dates/tz";
import { checkinSchema, isMissingTable, waterSchema, weightLogSchema } from "@/lib/metrics/metrics";
import { createClient } from "@/lib/supabase/server";

const SETUP_MESSAGE =
  "This needs one more database step. Run supabase/migrations/20261108000200_daily_metrics.sql in the Supabase SQL Editor.";

function refresh() {
  revalidatePath("/app/body");
  revalidatePath("/app");
}

function firstProblem(error: z.ZodError): FormState {
  const fieldErrors = z.flattenError(error).fieldErrors;
  const formErrors = z.flattenError(error).formErrors;
  const first =
    formErrors[0] ??
    Object.values(fieldErrors)
      .flat()
      .find((message): message is string => typeof message === "string");
  return { error: first ?? "Check the form and try again.", fieldErrors };
}

/** Today in the person's timezone, plus their units and current water for the day. */
async function context(userId: string) {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone, units")
    .eq("id", userId)
    .maybeSingle();
  return {
    supabase,
    today: todayIn(safeTimezone(profile?.timezone)),
    units: profile?.units === "imperial" ? ("imperial" as const) : ("metric" as const),
  };
}

/** Writes some columns of today's row, creating the row if needed. */
async function saveToday(userId: string, values: Record<string, unknown>) {
  const { supabase, today } = await context(userId);
  const { error } = await supabase
    .from("daily_metrics")
    .upsert({ user_id: userId, day: today, ...values }, { onConflict: "user_id,day" });
  return { error, supabase, today };
}

/** Adds or removes water for today. Used by the + and - buttons. */
export async function changeWater(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = waterSchema.safeParse({ delta: formData.get("delta") });
  if (!parsed.success) return;

  const { supabase, today } = await context(user.id);
  const { data: existing, error: readError } = await supabase
    .from("daily_metrics")
    .select("water_ml")
    .eq("day", today)
    .maybeSingle();
  if (readError) {
    if (!isMissingTable(readError)) console.error("[body] water read failed:", readError.message);
    return;
  }

  const next = Math.min(20000, Math.max(0, (Number(existing?.water_ml) || 0) + parsed.data.delta));
  const { error } = await supabase
    .from("daily_metrics")
    .upsert({ user_id: user.id, day: today, water_ml: next }, { onConflict: "user_id,day" });
  if (error) console.error("[body] water save failed:", error.message);

  refresh();
}

export type AddWaterResult = { ok: true; totalMl: number } | { ok: false; error: string };

/** Adds an amount of water to today, for example from a coach suggestion. */
export async function addWaterMl(ml: unknown): Promise<AddWaterResult> {
  const user = await requireUser();
  const parsed = z.number().int().min(50).max(3000).safeParse(ml);
  if (!parsed.success) return { ok: false, error: "Pick an amount between 50 and 3000 ml." };

  const { supabase, today } = await context(user.id);
  const { data: existing, error: readError } = await supabase
    .from("daily_metrics")
    .select("water_ml")
    .eq("day", today)
    .maybeSingle();
  if (readError) {
    if (isMissingTable(readError)) return { ok: false, error: SETUP_MESSAGE };
    console.error("[body] water read failed:", readError.message);
    return { ok: false, error: "Could not add the water. Try again." };
  }

  const totalMl = Math.min(20000, (Number(existing?.water_ml) || 0) + parsed.data);
  const { error } = await supabase
    .from("daily_metrics")
    .upsert({ user_id: user.id, day: today, water_ml: totalMl }, { onConflict: "user_id,day" });
  if (error) {
    console.error("[body] water save failed:", error.message);
    return { ok: false, error: "Could not add the water. Try again." };
  }

  refresh();
  return { ok: true, totalMl };
}

/** Logs today's weight, and keeps the profile weight current for the calorie plan. */
export async function logWeight(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const { units } = await context(user.id);

  const parsed = weightLogSchema.safeParse({ units, weight: formData.get("weight") });
  if (!parsed.success) return firstProblem(parsed.error);

  const { error, supabase } = await saveToday(user.id, { weight_kg: parsed.data.weightKg });
  if (error) {
    if (isMissingTable(error)) return { error: SETUP_MESSAGE };
    console.error("[body] weight save failed:", error.message);
    return { error: "We could not save your weight. Please try again." };
  }

  await supabase.from("profiles").update({ weight_kg: parsed.data.weightKg }).eq("id", user.id);

  refresh();
  return { message: "Weight saved." };
}

/** Saves last night's sleep and today's mood. Either can be left empty. */
export async function saveCheckin(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = checkinSchema.safeParse({
    sleep: formData.get("sleep"),
    mood: formData.get("mood"),
  });
  if (!parsed.success) return firstProblem(parsed.error);

  const values: Record<string, unknown> = {};
  if (parsed.data.sleep !== undefined) values.sleep_hours = Math.round(parsed.data.sleep * 10) / 10;
  if (parsed.data.mood !== undefined) values.mood = parsed.data.mood;

  const { error } = await saveToday(user.id, values);
  if (error) {
    if (isMissingTable(error)) return { error: SETUP_MESSAGE };
    console.error("[body] check-in save failed:", error.message);
    return { error: "We could not save that. Please try again." };
  }

  refresh();
  return { message: "Saved." };
}
