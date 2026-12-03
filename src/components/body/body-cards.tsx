"use client";

import { useActionState, useState } from "react";
import { Droplets, Minus, Plus } from "lucide-react";
import { changeWater, logWeight, saveCheckin } from "@/app/app/body/actions";
import { FormMessage } from "@/components/auth/form-parts";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialFormState } from "@/lib/auth/form-state";
import { MOODS, WATER_STEP_ML } from "@/lib/metrics/metrics";
import { cn } from "@/lib/utils";

export function WaterCard({ waterMl, targetMl }: { waterMl: number; targetMl: number }) {
  const percent = Math.min(100, (waterMl / targetMl) * 100);
  const done = waterMl >= targetMl;

  return (
    <section
      aria-labelledby="water-title"
      className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="water-title" className="text-2xl font-bold">
          Water
        </h2>
        <Droplets className="text-ice size-5" aria-hidden="true" />
      </div>
      <p className="font-display text-5xl font-bold tracking-tight tabular-nums">
        {(waterMl / 1000).toFixed(2).replace(/\.?0+$/, "")}
        <span className="text-muted-foreground ml-2 text-lg font-medium">
          of {(targetMl / 1000).toFixed(2).replace(/\.?0+$/, "")} L
        </span>
      </p>
      <div
        role="progressbar"
        aria-label="Water today"
        aria-valuemin={0}
        aria-valuemax={targetMl}
        aria-valuenow={waterMl}
        className="h-2 overflow-hidden rounded-full bg-white/10"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all",
            done ? "bg-ok" : "from-ice to-primary bg-gradient-to-r",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {[WATER_STEP_ML, WATER_STEP_ML * 2].map((amount) => (
          <form key={amount} action={changeWater}>
            <input type="hidden" name="delta" value={amount} />
            <Button type="submit" variant="outline" size="sm">
              <Plus /> {amount} ml
            </Button>
          </form>
        ))}
        <form action={changeWater}>
          <input type="hidden" name="delta" value={-WATER_STEP_ML} />
          <Button type="submit" variant="ghost" size="sm" disabled={waterMl <= 0}>
            <Minus /> Undo {WATER_STEP_ML} ml
          </Button>
        </form>
      </div>
    </section>
  );
}

export function WeightForm({ unit, latest }: { unit: "kg" | "lb"; latest?: string }) {
  const [state, action] = useActionState(logWeight, initialFormState);
  const [value, setValue] = useState("");

  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      <FormMessage state={state} />
      <div className="flex items-end gap-3">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="weight-input">Today&apos;s weight ({unit})</Label>
          <Input
            id="weight-input"
            name="weight"
            inputMode="decimal"
            autoComplete="off"
            value={value}
            placeholder={latest ?? (unit === "kg" ? "76" : "168")}
            aria-invalid={state.fieldErrors?.weight ? true : undefined}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <SubmitButton pendingLabel="Saving">Save</SubmitButton>
      </div>
    </form>
  );
}

export function CheckinForm({ sleep, mood }: { sleep: number | null; mood: number | null }) {
  const [state, action] = useActionState(saveCheckin, initialFormState);
  const [sleepText, setSleepText] = useState(sleep === null ? "" : String(sleep));
  const [chosenMood, setChosenMood] = useState<number | null>(mood);

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormMessage state={state} />
      <input type="hidden" name="mood" value={chosenMood ?? ""} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="sleep-input">Sleep last night (hours)</Label>
        <Input
          id="sleep-input"
          name="sleep"
          inputMode="decimal"
          autoComplete="off"
          value={sleepText}
          placeholder="7.5"
          aria-invalid={state.fieldErrors?.sleep ? true : undefined}
          onChange={(event) => setSleepText(event.target.value)}
        />
      </div>

      <div role="group" aria-label="Mood" className="flex flex-col gap-1.5">
        <span className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
          Mood today
        </span>
        <div className="grid grid-cols-5 gap-1.5">
          {MOODS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={chosenMood === option.value}
              onClick={() => setChosenMood(chosenMood === option.value ? null : option.value)}
              className={cn(
                "focus-visible:ring-ring/50 h-11 rounded-xl border text-sm font-semibold transition-colors outline-none focus-visible:ring-3",
                chosenMood === option.value
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border text-muted-foreground hover:border-ring/50 hover:text-foreground bg-white/[.03]",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <SubmitButton pendingLabel="Saving">Save check-in</SubmitButton>
      </div>
    </form>
  );
}
