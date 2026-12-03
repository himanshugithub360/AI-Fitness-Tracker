import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Droplets, Dumbbell, Flame, Pencil, Timer, Utensils, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { CalorieRing } from "@/components/dashboard/calorie-ring";
import { WeekChart } from "@/components/dashboard/week-chart";
import { MacroBar } from "@/components/food/day-summary";
import { requireUser } from "@/lib/auth/session";
import { addDays, dayRange, hourIn, safeTimezone, todayIn } from "@/lib/dates/tz";
import {
  computeStreak,
  daysWithRows,
  lastDays,
  sumByDay,
  weekdayShort,
} from "@/lib/dashboard/week";
import { sumActivities, toActivityEntry } from "@/lib/activity/catalog";
import { sumEntries, toFoodEntry } from "@/lib/food/totals";
import { loadMetrics } from "@/lib/metrics/data";
import { waterTargetMl } from "@/lib/metrics/metrics";
import { ACTIVITY_LABELS, GOAL_LABELS } from "@/lib/nutrition/labels";
import {
  ACTIVITY_LEVELS,
  GOAL_TYPES,
  type ActivityLevel,
  type GoalType,
} from "@/lib/nutrition/targets";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Today | APEX" };

export default function AppHomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-5 py-8 sm:px-8 sm:py-12">
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function Tile({
  href,
  icon,
  value,
  unit,
  label,
}: {
  href: string;
  icon: ReactNode;
  value: string;
  unit?: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="glass hover:border-ring/50 focus-visible:ring-ring/50 flex flex-col gap-3 rounded-3xl p-4 transition-colors outline-none focus-visible:ring-3 sm:p-5"
    >
      <span className="text-ice" aria-hidden="true">
        {icon}
      </span>
      <p className="font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
        {value}
        {unit && <span className="text-muted-foreground ml-1 text-sm font-medium">{unit}</span>}
      </p>
      <p className="text-muted-foreground font-mono text-xs tracking-widest uppercase">{label}</p>
    </Link>
  );
}

async function HomeContent() {
  // Signed-in content is different for every request, so skip prerendering it.
  await connection();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, onboarded, timezone, weight_kg, activity_level")
    .eq("id", user.id)
    .maybeSingle();

  // New accounts set up their plan first.
  if (profile && !profile.onboarded) redirect("/onboarding");

  const timezone = safeTimezone(profile?.timezone);
  const today = todayIn(timezone);
  const todayRange = dayRange(today, timezone);
  const weekStart = dayRange(addDays(today, -6), timezone).start;
  const streakStart = dayRange(addDays(today, -60), timezone).start;

  const [
    { data: goal },
    { data: foodWeek },
    { data: foodDays },
    { data: activityDays },
    { data: activityToday },
    metrics,
  ] = await Promise.all([
    supabase
      .from("goals")
      .select("goal_type, daily_calories, protein_g, carbs_g, fat_g, target_weight_kg")
      .eq("is_active", true)
      .maybeSingle(),
    supabase
      .from("food_logs")
      .select("id, name, meal_type, calories, protein_g, carbs_g, fat_g, logged_at")
      .gte("logged_at", weekStart.toISOString())
      .lt("logged_at", todayRange.end.toISOString()),
    supabase
      .from("food_logs")
      .select("logged_at")
      .gte("logged_at", streakStart.toISOString())
      .lt("logged_at", todayRange.end.toISOString())
      .limit(2000),
    supabase
      .from("activity_logs")
      .select("logged_at")
      .gte("logged_at", streakStart.toISOString())
      .lt("logged_at", todayRange.end.toISOString())
      .limit(2000),
    supabase
      .from("activity_logs")
      .select("id, name, duration_min, calories_burned, logged_at")
      .gte("logged_at", todayRange.start.toISOString())
      .lt("logged_at", todayRange.end.toISOString()),
    loadMetrics(supabase, today, 1),
  ]);

  const week = (foodWeek ?? []).map(toFoodEntry);
  const byDay = sumByDay(
    week.map((entry) => ({ logged_at: entry.logged_at, value: entry.calories })),
    timezone,
  );
  const bars = lastDays(today, 7).map((day) => ({
    day,
    label: weekdayShort(day),
    value: Math.round(byDay.get(day) ?? 0),
    isToday: day === today,
  }));

  const eatenToday = sumEntries(
    week.filter((entry) => todayIn(timezone, new Date(entry.logged_at)) === today),
  );
  const activity = sumActivities((activityToday ?? []).map(toActivityEntry));
  const streak = computeStreak(
    daysWithRows([...(foodDays ?? []), ...(activityDays ?? [])], timezone),
    today,
  );

  const targetCalories = goal ? Number(goal.daily_calories) : 0;
  const waterMl = metrics.rows.find((row) => row.day === today)?.water_ml ?? 0;
  const waterTarget = waterTargetMl(Number(profile?.weight_kg));
  const name = profile?.display_name ?? user.email?.split("@")[0] ?? "there";
  const goalType = GOAL_TYPES.find((g) => g === goal?.goal_type) as GoalType | undefined;
  const activityLevel = ACTIVITY_LEVELS.find((a) => a === profile?.activity_level) as
    ActivityLevel | undefined;

  return (
    <>
      <header className="flex flex-col gap-2">
        <span className="eyebrow">
          {new Intl.DateTimeFormat("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: timezone,
          }).format(new Date())}
        </span>
        <h1 className="text-4xl font-bold sm:text-5xl">
          {greetingFor(hourIn(timezone))}, <span className="text-heat">{name}</span>
        </h1>
      </header>

      {error && (
        <p
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-xl border px-4 py-3 text-sm"
        >
          We could not load your profile. Try refreshing the page.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section
          aria-label="Calories today"
          className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
        >
          <CalorieRing eaten={eatenToday.calories} target={targetCalories} />
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: "Eaten", value: eatenToday.calories },
              { label: "Target", value: targetCalories || "-" },
              { label: "Burned", value: activity.calories },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="font-display text-2xl font-bold tabular-nums">
                  {typeof stat.value === "number" ? stat.value.toLocaleString("en-US") : stat.value}
                </p>
                <p className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-label="Macros today"
          className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-2xl font-bold">Macros</h2>
            {goalType && <Badge variant="ice">{GOAL_LABELS[goalType]}</Badge>}
            {activityLevel && <Badge variant="secondary">{ACTIVITY_LABELS[activityLevel]}</Badge>}
            <Link
              href="/onboarding"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              <Pencil /> Edit plan
            </Link>
          </div>
          <MacroBar
            label="Protein"
            value={eatenToday.proteinG}
            target={goal?.protein_g ?? null}
            color="bg-ice"
          />
          <MacroBar
            label="Carbs"
            value={eatenToday.carbsG}
            target={goal?.carbs_g ?? null}
            color="bg-gold"
          />
          <MacroBar
            label="Fat"
            value={eatenToday.fatG}
            target={goal?.fat_g ?? null}
            color="bg-ember"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/app/food" className={buttonVariants()}>
              <Utensils /> Log food
            </Link>
            <Link href="/app/activity" className={buttonVariants({ variant: "outline" })}>
              <Dumbbell /> Log activity
            </Link>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile
          href="/app/food"
          icon={<Zap className="size-5" />}
          value={String(streak)}
          unit={streak === 1 ? "day" : "days"}
          label="Streak"
        />
        <Tile
          href="/app/activity"
          icon={<Flame className="size-5" />}
          value={activity.calories.toLocaleString("en-US")}
          unit="kcal"
          label="Burned"
        />
        <Tile
          href="/app/activity"
          icon={<Timer className="size-5" />}
          value={String(activity.minutes)}
          unit="min"
          label="Active"
        />
        <Tile
          href="/app/body"
          icon={<Droplets className="size-5" />}
          value={metrics.available ? (waterMl / 1000).toFixed(2).replace(/\.?0+$/, "") || "0" : "-"}
          unit={
            metrics.available
              ? `/ ${(waterTarget / 1000).toFixed(2).replace(/\.?0+$/, "")} L`
              : undefined
          }
          label="Water"
        />
      </div>

      <section
        aria-labelledby="week-title"
        className="glass flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      >
        <h2 id="week-title" className="text-2xl font-bold">
          This week
        </h2>
        <WeekChart bars={bars} target={targetCalories} />
      </section>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading your day">
      <div className="h-4 w-40 animate-pulse rounded-full bg-white/10" />
      <div className="h-12 w-80 animate-pulse rounded-xl bg-white/10" />
      <div className="h-72 w-full animate-pulse rounded-3xl bg-white/5" />
      <div className="h-28 w-full animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}
