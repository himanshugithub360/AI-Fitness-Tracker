import { z } from "zod";
import { isValidDay } from "@/lib/dates/tz";

/** An empty box means zero. */
const burned = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? 0 : Number(value)),
  z
    .number("Calories burned must be a number.")
    .min(0, "Calories burned cannot be negative.")
    .max(5000, "That is more than 5,000 calories."),
);

export const activitySchema = z.object({
  day: z.string().refine(isValidDay, "Pick a real day."),
  name: z.string().trim().min(1, "Enter the activity.").max(200, "Use 200 characters or fewer."),
  minutes: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : Number(value)),
    z
      .number("Enter how many minutes.")
      .int("Use whole minutes.")
      .min(1, "Enter at least 1 minute.")
      .max(1440, "A day only has 1,440 minutes."),
  ),
  calories: burned,
});

export const activityUpdateSchema = activitySchema.extend({ id: z.uuid("Unknown entry.") });
export const activityDeleteSchema = z.object({ id: z.uuid("Unknown entry.") });
