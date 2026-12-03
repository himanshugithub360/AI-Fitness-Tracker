import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckinForm, WaterCard, WeightForm } from "@/components/body/body-cards";
import { WeightChart } from "@/components/body/weight-chart";
import { requireUser } from "@/lib/auth/session";
import { safeTimezone, todayIn } from "@/lib/dates/tz";
import { loadMetrics } from "@/lib/metrics/data";
import { waterTargetMl, weightUnitLabel } from "@/lib/metrics/metrics";
import { kgToLb } from "@/lib/nutrition/targets";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Body | APEX" };

export default function BodyPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-8 sm:px-8 sm:py-12">
      <Suspense fallback={<BodySkeleton />}>
        <BodyContent />
      </Suspense>
    </main>
  );
}

async function BodyContent() {
  // Each person's numbers are different, so skip prerendering.
  await connection();
  const user = await requireUser();
  const supabase = await createClient();

  const [{ data: profile }, { data: goal }] = await Promise.all([
    supabase
      .from("profiles")
      .select("timezone, onboarded, weight_kg, units")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("goals").select("target_weight_kg").eq("is_active", true).maybeSingle(),
  ]);
  if (profile && !profile.onboarded) redirect("/onboarding");

  const today = todayIn(safeTimezone(profile?.timezone));
  const units = profile?.units === "imperial" ? "imperial" : "metric";
  const unit = weightUnitLabel(units);
  const { available, rows } = await loadMetrics(supabase, today, 30);

  const todayRow = rows.find((row) => row.day === today);
  const weights = rows
    .filter((row) => row.weight_kg !== null)
    .map((row) => ({ day: row.day, kg: row.weight_kg as number }));
  const latest = weights[weights.length - 1];
  const first = weights[0];
  const show = (kg: number) => (units === "imperial" ? kgToLb(kg) : kg).toFixed(1);
  const change =
    latest && first && weights.length > 1 ? Number(show(latest.kg)) - Number(show(first.kg)) : null;
  const targetKg =
    goal?.target_weight_kg === null || goal?.target_weight_kg === undefined
      ? null
      : Number(goal.target_weight_kg);

  return (
    <>
      <h1 className="text-4xl font-bold sm:text-5xl">Body</h1>

      {!available && (
        <p
          role="status"
          className="border-gold/40 bg-gold/10 text-gold rounded-2xl border px-4 py-3 text-sm"
        >
          One database step is missing. Run{" "}
          <span className="font-mono">supabase/migrations/20261108000200_daily_metrics.sql</span> in
          the Supabase SQL Editor, then refresh. Until then water, weight, sleep and mood cannot be
          saved.
        </p>
      )}

      <WaterCard
        waterMl={todayRow?.water_ml ?? 0}
        targetMl={waterTargetMl(Number(profile?.weight_kg))}
      />

      <section
        aria-labelledby="weight-title"
        className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="weight-title" className="text-2xl font-bold">
            Weight
          </h2>
          {latest && (
            <span className="text-muted-foreground font-mono text-sm">
              {show(latest.kg)} {unit}
              {change !== null &&
                ` · ${change > 0 ? "+" : ""}${change.toFixed(1)} over ${weights.length} logs`}
            </span>
          )}
        </div>
        <WeightChart points={weights} targetKg={targetKg} units={units} />
        <WeightForm unit={unit} latest={latest ? show(latest.kg) : undefined} />
      </section>

      <section
        aria-labelledby="checkin-title"
        className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
      >
        <h2 id="checkin-title" className="text-2xl font-bold">
          Sleep and mood
        </h2>
        <CheckinForm
          key={today}
          sleep={todayRow?.sleep_hours ?? null}
          mood={todayRow?.mood ?? null}
        />
      </section>
    </>
  );
}

function BodySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your body data">
      <div className="h-12 w-40 animate-pulse rounded-xl bg-white/10" />
      <div className="h-48 w-full animate-pulse rounded-3xl bg-white/5" />
      <div className="h-72 w-full animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}
