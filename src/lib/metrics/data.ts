import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/dates/tz";
import { isMissingTable } from "./metrics";

export type DailyMetric = {
  day: string;
  weight_kg: number | null;
  water_ml: number;
  sleep_hours: number | null;
  mood: number | null;
};

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));

export function toDailyMetric(row: Record<string, unknown>): DailyMetric {
  return {
    day: String(row.day),
    weight_kg: num(row.weight_kg),
    water_ml: Number(row.water_ml) || 0,
    sleep_hours: num(row.sleep_hours),
    mood: num(row.mood),
  };
}

/**
 * The person's daily metrics for a window of days ending on `today`. Returns
 * `available: false` instead of failing when the daily_metrics table has not been
 * created yet, so the rest of the app keeps working before the SQL is run.
 */
export async function loadMetrics(
  supabase: SupabaseClient,
  today: string,
  days: number,
): Promise<{ available: boolean; rows: DailyMetric[] }> {
  const { data, error } = await supabase
    .from("daily_metrics")
    .select("day, weight_kg, water_ml, sleep_hours, mood")
    .gte("day", addDays(today, -(days - 1)))
    .lte("day", today)
    .order("day", { ascending: true });

  if (error) {
    if (!isMissingTable(error)) console.error("[metrics] load failed:", error.message);
    return { available: false, rows: [] };
  }
  return { available: true, rows: (data ?? []).map(toDailyMetric) };
}
