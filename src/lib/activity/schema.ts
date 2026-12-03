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

/** Several activities saved at once, from voice or the coach. */
export const activityItemsSchema = z.object({
  day: z.string().refine(isValidDay, "Pick a real day."),
  source: z.enum(["voice", "coach"]),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Every activity needs a name.").max(200),
        minutes: z
          .number("Enter how many minutes.")
          .int("Use whole minutes.")
          .min(1, "Enter at least 1 minute.")
          .max(1440, "A day only has 1,440 minutes."),
        calories: z
          .number("Calories burned must be a number.")
          .min(0, "Calories burned cannot be negative.")
          .max(5000, "That is more than 5,000 calories."),
      }),
    )
    .min(1, "Keep at least one activity.")
    .max(6, "Save at most 6 activities at a time."),
});

export type ActivityItemsInput = z.infer<typeof activityItemsSchema>;

export const activityUpdateSchema = activitySchema.extend({ id: z.uuid("Unknown entry.") });
export const activityDeleteSchema = z.object({ id: z.uuid("Unknown entry.") });
