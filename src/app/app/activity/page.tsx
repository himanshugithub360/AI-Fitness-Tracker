import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActivityPanel } from "@/components/activity/activity-panel";
import { DaySwitcher } from "@/components/food/day-switcher";
import { FALLBACK_WEIGHT_KG, sumActivities, toActivityEntry } from "@/lib/activity/catalog";
import { requireUser } from "@/lib/auth/session";
import { dayRange, isValidDay, safeTimezone, todayIn } from "@/lib/dates/tz";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Activity | APEX" };

export default function ActivityPage(props: PageProps<"/app/activity">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-8 sm:px-8 sm:py-12">
      <Suspense fallback={<ActivitySkeleton />}>
        <ActivityContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function ActivityContent({
  searchParams,
}: {
  searchParams: PageProps<"/app/activity">["searchParams"];
}) {
  // Each person's log is different, so skip prerendering.
  await connection();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone, onboarded, weight_kg")
    .eq("id", user.id)
    .maybeSingle();
  if (profile && !profile.onboarded) redirect("/onboarding");

  const timezone = safeTimezone(profile?.timezone);
  const today = todayIn(timezone);
  const requested = (await searchParams).day;
  const day = typeof requested === "string" && isValidDay(requested) ? requested : today;
  const { start, end } = dayRange(day, timezone);

  const { data: rows } = await supabase
    .from("activity_logs")
    .select("id, name, duration_min, calories_burned, logged_at")
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString())
    .order("logged_at", { ascending: true });

  const entries = (rows ?? []).map(toActivityEntry);
  const totals = sumActivities(entries);
  const weightKg = Number(profile?.weight_kg) || FALLBACK_WEIGHT_KG;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold sm:text-5xl">Activity</h1>
        <DaySwitcher day={day} today={today} basePath="/app/activity" />
      </div>

      <section
        aria-label="Day summary"
        className="glass grid grid-cols-3 gap-3 rounded-3xl p-5 text-center sm:p-6"
      >
        {[
          { label: "Burned", value: totals.calories.toLocaleString("en-US"), unit: "kcal" },
          { label: "Active", value: String(totals.minutes), unit: "min" },
          { label: "Sessions", value: String(totals.sessions), unit: "" },
        ].map((stat) => (
          <div key={stat.label}>
            <p className="font-display text-4xl font-bold tabular-nums sm:text-5xl">
              {stat.value}
              {stat.unit && (
                <span className="text-muted-foreground ml-1 text-base font-medium">
                  {stat.unit}
                </span>
              )}
            </p>
            <p className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
              {stat.label}
            </p>
          </div>
        ))}
      </section>

      <ActivityPanel key={day} entries={entries} day={day} weightKg={weightKg} />
    </>
  );
}

function ActivitySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your activity">
      <div className="h-12 w-56 animate-pulse rounded-xl bg-white/10" />
      <div className="h-28 w-full animate-pulse rounded-3xl bg-white/5" />
      <div className="h-44 w-full animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}
