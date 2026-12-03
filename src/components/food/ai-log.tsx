"use client";

import { useState } from "react";
import { Camera, CircleCheck, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  toReviewItems,
  type ReviewItem,
  type ReviewSource,
  type Suggestion,
} from "@/lib/food-review/review";
import { MEAL_LABELS, mealForHour, type MealType } from "@/lib/food/meals";
import { cn } from "@/lib/utils";
import { FoodReview } from "./food-review";
import { PhotoCapture } from "./photo-capture";

type Mode = "photo";

const MODES: { mode: Mode; label: string; icon: typeof Camera }[] = [
  { mode: "photo", label: "Photo", icon: Camera },
];

type Review = { items: ReviewItem[]; source: ReviewSource; info: string; id: number };

/**
 * AI logging on the Food page: capture a meal (photo for now), check the suggestions,
 * and save them to the log.
 */
export function AiLog({ day, today }: { day: string; today: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("photo");
  const [review, setReview] = useState<Review | null>(null);
  const [defaultMeal, setDefaultMeal] = useState<MealType>("lunch");
  const [saved, setSaved] = useState<string | null>(null);

  function startReview(source: ReviewSource, suggestions: Suggestion[], info: string) {
    const id = Date.now();
    setDefaultMeal(day === today ? mealForHour(new Date().getHours()) : "lunch");
    setReview({ items: toReviewItems(suggestions, `${source}-${id}`), source, info, id });
    setSaved(null);
  }

  function close() {
    setReview(null);
    setSaved(null);
    setOpen(false);
  }

  if (!open) {
    return (
      <section className="glass relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="aurora pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="eyebrow">AI food snap</span>
            <p className="text-xl font-bold">Take a photo, we count the calories.</p>
            <p className="text-muted-foreground text-sm">
              Every dish on the plate, with portions and macros. You check before it saves.
            </p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <Camera /> Snap a meal
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="ai-log-title"
      className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="text-primary size-5" aria-hidden />
          <h2 id="ai-log-title" className="text-2xl font-bold">
            Log with AI
          </h2>
        </div>
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={close}>
          <X />
        </Button>
      </div>

      {saved && (
        <p role="status" className="text-ok flex items-center gap-2 text-sm font-semibold">
          <CircleCheck className="size-4" aria-hidden /> {saved}
        </p>
      )}

      {review ? (
        <>
          <FoodReview
            key={review.id}
            initialItems={review.items}
            day={day}
            defaultMeal={defaultMeal}
            source={review.source}
            onCancel={() => setReview(null)}
            onSaved={(count, meal) => {
              setReview(null);
              setSaved(`Added ${count} ${count === 1 ? "item" : "items"} to ${MEAL_LABELS[meal]}.`);
            }}
          />
          {review.info && (
            <p className="text-muted-foreground flex items-start gap-1.5 text-xs">
              <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
              {review.info}
            </p>
          )}
        </>
      ) : (
        <>
          {MODES.length > 1 && (
            <div role="tablist" aria-label="How to log" className="grid grid-flow-col gap-1.5">
              {MODES.map(({ mode: value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={mode === value}
                  onClick={() => setMode(value)}
                  className={cn(
                    "focus-visible:ring-ring/50 flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors outline-none focus-visible:ring-3",
                    mode === value
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground hover:border-ring/50 hover:text-foreground bg-white/[.03]",
                  )}
                >
                  <Icon className="size-4" aria-hidden /> {label}
                </button>
              ))}
            </div>
          )}
          {mode === "photo" && (
            <PhotoCapture onResult={(items, info) => startReview("photo", items, info)} />
          )}
        </>
      )}
    </section>
  );
}
