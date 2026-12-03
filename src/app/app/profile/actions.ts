"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/form-state";
import { deleteAccountSchema, profileSettingsSchema } from "@/lib/metrics/metrics";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function firstProblem(error: z.ZodError): FormState {
  const fieldErrors = z.flattenError(error).fieldErrors;
  const first = Object.values(fieldErrors)
    .flat()
    .find((message): message is string => typeof message === "string");
  return { error: first ?? "Check the form and try again.", fieldErrors };
}

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = profileSettingsSchema.safeParse({
    displayName: formData.get("displayName"),
    units: formData.get("units"),
    timezone: formData.get("timezone"),
  });
  if (!parsed.success) return firstProblem(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      units: parsed.data.units,
      timezone: parsed.data.timezone,
    })
    .eq("id", user.id);
  if (error) {
    console.error("[profile] update failed:", error.message);
    return { error: "We could not save your changes. Please try again." };
  }

  revalidatePath("/app", "layout");
  return { message: "Saved." };
}

/**
 * Permanently deletes the account and everything in it. The database removes the profile
 * and every log along with the sign-in, so nothing is left behind.
 */
export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = deleteAccountSchema.safeParse({ confirm: formData.get("confirm") });
  if (!parsed.success) return firstProblem(parsed.error);

  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[profile] account deletion failed:", error.message);
    return { error: "We could not delete your account. Please try again." };
  }

  // The sign-in no longer exists, so this only clears the leftover cookies.
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Nothing to do: the account is already gone.
  }

  redirect("/login?deleted=1");
}
