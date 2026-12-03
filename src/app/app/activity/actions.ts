"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/form-state";
import { activityLoggedAt } from "@/lib/activity/catalog";
import {
  activityDeleteSchema,
  activityItemsSchema,
  activitySchema,
  activityUpdateSchema,
} from "@/lib/activity/schema";
import { safeTimezone } from "@/lib/dates/tz";
import { createClient } from "@/lib/supabase/server";

const round1 = (value: number) => Math.round(value * 10) / 10;

function refresh() {
  revalidatePath("/app/activity");
  revalidatePath("/app");
}

function problems(error: z.ZodError): FormState {
  const fieldErrors = z.flattenError(error).fieldErrors;
  const first = Object.values(fieldErrors)
    .flat()
    .find((message): message is string => typeof message === "string");
  return { error: first ?? "Check the form and try again.", fieldErrors };
}

/** Adds an activity to a day. Returns message "saved" so the form can close. */
export async function addActivity(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = activitySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return problems(parsed.error);
  const d = parsed.data;

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const { error } = await supabase.from("activity_logs").insert({
    user_id: user.id,
    logged_at: activityLoggedAt(d.day, safeTimezone(profile?.timezone)).toISOString(),
    name: d.name,
    duration_min: d.minutes,
    calories_burned: round1(d.calories),
    source: "manual",
  });
  if (error) {
    console.error("[activity] add failed:", error.message);
    return { error: "We could not save that. Please try again." };
  }

  refresh();
  return { message: "saved" };
}

export type SaveActivitiesResult = { ok: true; count: number } | { ok: false; error: string };

/** Saves several reviewed activities at once, from voice or the coach. */
export async function addActivityItems(input: unknown): Promise<SaveActivitiesResult> {
  const user = await requireUser();

  const parsed = activityItemsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the activities." };
  }
  const d = parsed.data;

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();
  const loggedAt = activityLoggedAt(d.day, safeTimezone(profile?.timezone)).toISOString();

  const { error } = await supabase.from("activity_logs").insert(
    d.items.map((item) => ({
      user_id: user.id,
      logged_at: loggedAt,
      name: item.name,
      duration_min: item.minutes,
      calories_burned: round1(item.calories),
      source: d.source,
    })),
  );
  if (error) {
    console.error("[activity] add items failed:", error.message);
    return { ok: false, error: "We could not save those. Please try again." };
  }

  refresh();
  revalidatePath("/app/food");
  return { ok: true, count: d.items.length };
}

export async function updateActivity(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();

  const parsed = activityUpdateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return problems(parsed.error);
  const d = parsed.data;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("activity_logs")
    .update({ name: d.name, duration_min: d.minutes, calories_burned: round1(d.calories) })
    .eq("id", d.id)
    .select("id");
  if (error) {
    console.error("[activity] update failed:", error.message);
    return { error: "We could not save your changes. Please try again." };
  }
  if (!updated?.length) return { error: "That entry no longer exists." };

  refresh();
  return { message: "saved" };
}

export async function deleteActivity(formData: FormData): Promise<void> {
  await requireUser();

  const parsed = activityDeleteSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return;

  const supabase = await createClient();
  const { error } = await supabase.from("activity_logs").delete().eq("id", parsed.data.id);
  if (error) console.error("[activity] delete failed:", error.message);

  refresh();
}
