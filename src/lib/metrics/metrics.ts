import { z } from "zod";
import { lbToKg, type Units } from "@/lib/nutrition/targets";

export const WATER_STEP_ML = 250;
export const MOODS = [
  { value: 1, label: "Low" },
  { value: 2, label: "Down" },
  { value: 3, label: "Okay" },
  { value: 4, label: "Good" },
  { value: 5, label: "Great" },
] as const;

/** A daily water goal: about 35 ml per kilo of body weight, in 250 ml glasses, 1.5 to 4.5 litres. */
export function waterTargetMl(weightKg?: number | null): number {
  if (!weightKg || weightKg <= 0) return 2500;
  const glasses = Math.round((weightKg * 35) / WATER_STEP_ML);
  return Math.min(4500, Math.max(1500, glasses * WATER_STEP_ML));
}

const empty = (value: unknown) => value === "" || value === null || value === undefined;
const number = (value: unknown) => (empty(value) ? undefined : Number(value));

/** A weight typed in the person's own units, turned into kilograms. */
export const weightLogSchema = z
  .object({
    units: z.enum(["metric", "imperial"]),
    weight: z.preprocess(number, z.number("Enter your weight.").positive("Enter your weight.")),
  })
  .transform((value, context) => {
    const weightKg =
      Math.round((value.units === "imperial" ? lbToKg(value.weight) : value.weight) * 10) / 10;
    if (weightKg < 20 || weightKg > 400) {
      context.addIssue({ code: "custom", path: ["weight"], message: "That weight looks wrong." });
      return z.NEVER;
    }
    return { weightKg };
  });

export function weightUnitLabel(units: Units) {
  return units === "imperial" ? "lb" : "kg";
}

export const waterSchema = z.object({
  delta: z.preprocess(
    number,
    z
      .number("Pick an amount.")
      .int()
      .min(-2000)
      .max(2000)
      .refine((n) => n !== 0, "Pick an amount."),
  ),
});

export const checkinSchema = z
  .object({
    sleep: z.preprocess(
      number,
      z
        .number("Sleep must be a number.")
        .min(0, "Sleep cannot be negative.")
        .max(24, "A day has 24 hours.")
        .optional(),
    ),
    mood: z.preprocess(number, z.number().int().min(1).max(5).optional()),
  })
  .refine((value) => value.sleep !== undefined || value.mood !== undefined, {
    message: "Enter your sleep or pick a mood.",
  });

export const profileSettingsSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your name.").max(80, "Use 80 characters or fewer."),
  units: z.enum(["metric", "imperial"]),
  timezone: z
    .string()
    .trim()
    .min(1, "Enter a timezone.")
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, "That is not a known timezone, for example Asia/Kolkata."),
});

export const deleteAccountSchema = z.object({
  confirm: z.string().refine((value) => value.trim() === "DELETE", "Type DELETE to confirm."),
});

/** True when Supabase says a table does not exist yet, for example before a migration is run. */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    /could not find the table|does not exist/i.test(error.message ?? "")
  );
}
