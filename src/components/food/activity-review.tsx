"use client";

import { useState, useTransition } from "react";
import { Check, Dumbbell, LoaderCircle, Trash2 } from "lucide-react";
import { addActivityItems } from "@/app/app/activity/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { VoiceActivity } from "@/lib/voice/parse";

type Card = { key: string; name: string; minutes: string; calories: string; perMinute: number };

/** Suggested activities as editable cards; changing the minutes rescales the burn. */
export function ActivityReview({
  initial,
  day,
  source,
  onSaved,
}: {
  initial: VoiceActivity[];
  day: string;
  source: "voice" | "coach";
  onSaved: (count: number) => void;
}) {
  const [cards, setCards] = useState<Card[]>(() =>
    initial.map((activity, index) => ({
      key: `activity-${index}`,
      name: activity.name,
      minutes: String(activity.minutes),
      calories: String(activity.calories),
      perMinute: activity.minutes > 0 ? activity.calories / activity.minutes : 0,
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function update(index: number, change: Partial<Card>) {
    setCards((current) => current.map((card, i) => (i === index ? { ...card, ...change } : card)));
  }

  function save() {
    const items: VoiceActivity[] = [];
    for (const card of cards) {
      const minutes = Number(card.minutes);
      const calories = Number(card.calories || 0);
      if (!card.name.trim()) return setError("Every activity needs a name.");
      if (!Number.isInteger(minutes) || minutes < 1) {
        return setError(`Enter whole minutes for ${card.name}.`);
      }
      if (!Number.isFinite(calories) || calories < 0) {
        return setError(`Check the calories for ${card.name}.`);
      }
      items.push({ name: card.name.trim(), minutes, calories });
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await addActivityItems({ day, source, items });
        if (result.ok) onSaved(result.count);
        else setError(result.error);
      } catch {
        setError("We could not save those. Please try again.");
      }
    });
  }

  if (cards.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <span className="eyebrow flex items-center gap-1.5">
        <Dumbbell className="size-3.5" aria-hidden /> Activity
      </span>
      <ul className="flex flex-col gap-2">
        {cards.map((card, index) => (
          <li
            key={card.key}
            className="border-border grid grid-cols-[1fr_auto] gap-2 rounded-2xl border bg-white/[.03] p-4 sm:grid-cols-[1fr_6rem_6rem_auto] sm:items-end"
          >
            <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
              <label htmlFor={`${card.key}-name`} className="sr-only">
                Activity
              </label>
              <Input
                id={`${card.key}-name`}
                value={card.name}
                disabled={pending}
                onChange={(event) => update(index, { name: event.target.value })}
                className="h-9 font-semibold"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor={`${card.key}-minutes`}
                className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase"
              >
                Minutes
              </label>
              <Input
                id={`${card.key}-minutes`}
                inputMode="numeric"
                value={card.minutes}
                disabled={pending}
                onChange={(event) => {
                  const minutes = event.target.value;
                  const n = Number(minutes);
                  update(index, {
                    minutes,
                    ...(Number.isFinite(n) && n > 0 && card.perMinute > 0
                      ? { calories: String(Math.round(n * card.perMinute)) }
                      : {}),
                  });
                }}
                className="h-9 tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor={`${card.key}-calories`}
                className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase"
              >
                Burned kcal
              </label>
              <Input
                id={`${card.key}-calories`}
                inputMode="numeric"
                value={card.calories}
                disabled={pending}
                onChange={(event) => update(index, { calories: event.target.value })}
                className="h-9 tabular-nums"
              />
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${card.name || "this activity"}`}
              disabled={pending}
              onClick={() => setCards((current) => current.filter((_, i) => i !== index))}
              className="self-end"
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button variant="outline" onClick={save} disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Check />}
          {pending
            ? "Saving"
            : `Add ${cards.length} ${cards.length === 1 ? "activity" : "activities"}`}
        </Button>
      </div>
    </div>
  );
}
