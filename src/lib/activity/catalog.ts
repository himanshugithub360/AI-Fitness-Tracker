import { todayIn, zonedTimeToUtc } from "@/lib/dates/tz";

export type QuickActivity = {
  id: string;
  name: string;
  /** Metabolic equivalent: how many times your resting energy use this activity burns. */
  met: number;
};

/** One-tap activities. MET values come from the standard Compendium of Physical Activities. */
export const QUICK_ACTIVITIES: QuickActivity[] = [
  { id: "walking", name: "Walking", met: 3.5 },
  { id: "running", name: "Running", met: 9.8 },
  { id: "cycling", name: "Cycling", met: 7.5 },
  { id: "swimming", name: "Swimming", met: 6 },
  { id: "strength", name: "Strength training", met: 5 },
  { id: "yoga", name: "Yoga", met: 2.5 },
  { id: "hiit", name: "HIIT", met: 8 },
  { id: "cricket", name: "Cricket", met: 4.8 },
  { id: "badminton", name: "Badminton", met: 5.5 },
  { id: "football", name: "Football", met: 7 },
  { id: "dancing", name: "Dancing", met: 5 },
];

export const DEFAULT_MINUTES = 30;
export const FALLBACK_WEIGHT_KG = 70;

/** Calories burned: MET x body weight in kg x hours. A rough estimate, not a measurement. */
export function estimateBurn(met: number, weightKg: number, minutes: number): number {
  if (!(minutes > 0) || !(weightKg > 0)) return 0;
  return Math.round(met * weightKg * (minutes / 60));
}

/**
 * When to record an activity. On today it is right now. On any other day it is midday,
 * so the entry lands on the right day in the person's timezone.
 */
export function activityLoggedAt(day: string, timezone: string, now: Date = new Date()): Date {
  if (day === todayIn(timezone, now)) return now;
  return zonedTimeToUtc(day, 12, 0, timezone);
}

export type ActivityEntry = {
  id: string;
  name: string;
  duration_min: number;
  calories_burned: number;
  logged_at: string;
};

export function toActivityEntry(row: Record<string, unknown>): ActivityEntry {
  return {
    id: String(row.id),
    name: String(row.name),
    duration_min: Number(row.duration_min) || 0,
    calories_burned: Number(row.calories_burned) || 0,
    logged_at: String(row.logged_at),
  };
}

export function sumActivities(entries: Pick<ActivityEntry, "duration_min" | "calories_burned">[]) {
  return {
    minutes: entries.reduce((sum, entry) => sum + entry.duration_min, 0),
    calories: Math.round(entries.reduce((sum, entry) => sum + entry.calories_burned, 0)),
    sessions: entries.length,
  };
}
