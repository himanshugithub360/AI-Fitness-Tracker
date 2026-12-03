import { addDays, todayIn } from "@/lib/dates/tz";

/** The last `count` days ending on `today`, oldest first. */
export function lastDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(today, index - (count - 1)));
}

/** Adds up a value per local day. Each row's time is read in the person's timezone. */
export function sumByDay(
  rows: { logged_at: string; value: number }[],
  timezone: string,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const day = todayIn(timezone, new Date(row.logged_at));
    totals.set(day, (totals.get(day) ?? 0) + row.value);
  }
  return totals;
}

/** The set of local days that have at least one row. */
export function daysWithRows(rows: { logged_at: string }[], timezone: string): Set<string> {
  return new Set(rows.map((row) => todayIn(timezone, new Date(row.logged_at))));
}

/**
 * Consecutive days with something logged. The streak is still alive if today is empty
 * but yesterday is not, so a day is never lost until it has fully passed.
 */
export function computeStreak(days: Set<string>, today: string): number {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** "Mon", "Tue" and so on for a YYYY-MM-DD day. */
export function weekdayShort(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, date)),
  );
}
