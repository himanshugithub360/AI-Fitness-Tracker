import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { toCsv } from "@/lib/export/csv";
import { isMissingTable } from "@/lib/metrics/metrics";
import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 1000;

/** Reads every row the signed-in person can see, a page at a time. */
async function fetchAll(supabase: SupabaseClient, table: string, orderBy: string) {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(orderBy, { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      // A table that has not been created yet is simply empty.
      if (isMissingTable(error)) return rows;
      throw new Error(`${table}: ${error.message}`);
    }
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

function download(body: string, filename: string, type: string) {
  return new Response(body, {
    headers: {
      "Content-Type": `${type}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Your data, as files you can keep. ?type=all gives everything as JSON,
 * ?type=food and ?type=activity give spreadsheets.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return new Response("Sign in to export your data.", { status: 401 });

  const type = request.nextUrl.searchParams.get("type") ?? "all";
  const stamp = new Date().toISOString().slice(0, 10);

  try {
    if (type === "food") {
      const rows = await fetchAll(supabase, "food_logs", "logged_at");
      const columns = [
        "logged_at",
        "meal_type",
        "name",
        "calories",
        "protein_g",
        "carbs_g",
        "fat_g",
        "source",
      ];
      return download(toCsv(rows, columns), `apex-food-${stamp}.csv`, "text/csv");
    }

    if (type === "activity") {
      const rows = await fetchAll(supabase, "activity_logs", "logged_at");
      const columns = ["logged_at", "name", "duration_min", "calories_burned", "source"];
      return download(toCsv(rows, columns), `apex-activity-${stamp}.csv`, "text/csv");
    }

    if (type !== "all") return new Response("Unknown export type.", { status: 400 });

    const [profile, goals, food, activity, metrics] = await Promise.all([
      fetchAll(supabase, "profiles", "created_at"),
      fetchAll(supabase, "goals", "created_at"),
      fetchAll(supabase, "food_logs", "logged_at"),
      fetchAll(supabase, "activity_logs", "logged_at"),
      fetchAll(supabase, "daily_metrics", "day"),
    ]);
    const everything = {
      exported_at: new Date().toISOString(),
      account: { id: data.user.id, email: data.user.email },
      profile: profile[0] ?? null,
      goals,
      food_logs: food,
      activity_logs: activity,
      daily_metrics: metrics,
    };
    return download(
      JSON.stringify(everything, null, 2),
      `apex-export-${stamp}.json`,
      "application/json",
    );
  } catch (error) {
    console.error("[export] failed:", error instanceof Error ? error.message : error);
    return new Response("We could not build your export. Please try again.", { status: 500 });
  }
}
