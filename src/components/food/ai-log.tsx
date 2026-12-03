"use client";

import { useState } from "react";
import { Camera, CircleCheck, Mic, ScanBarcode, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  toReviewItems,
  type ReviewItem,
  type ReviewSource,
  type Suggestion,
} from "@/lib/food-review/review";
import { MEAL_LABELS, mealForHour, type MealType } from "@/lib/food/meals";
import { cn } from "@/lib/utils";
import type { VoiceActivity } from "@/lib/voice/parse";
import { ActivityReview } from "./activity-review";
import { BarcodeCapture } from "./barcode-capture";
import { FoodReview } from "./food-review";
import { PhotoCapture } from "./photo-capture";
import { VoiceCapture } from "./voice-capture";

type Mode = "photo" | "voice" | "barcode";

const MODES: { mode: Mode; label: string; icon: typeof Camera }[] = [
  { mode: "photo", label: "Photo", icon: Camera },
  { mode: "voice", label: "Voice", icon: Mic },
  { mode: "barcode", label: "Barcode", icon: ScanBarcode },
];

type Review = {
  id: number;
  source: ReviewSource;
  info: string;
  foods: ReviewItem[];
  activities: VoiceActivity[];
  meal: MealType;
  foodsDone: boolean;
  activitiesDone: boolean;
};

/**
 * AI logging on the Food page: capture a meal by photo or voice, check every suggestion,
 * and save it to the log. Nothing is saved without a tap.
 */
export function AiLog({ day, today }: { day: string; today: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("photo");
  const [review, setReview] = useState<Review | null>(null);
  const [saved, setSaved] = useState<string[]>([]);

  function start(
    source: ReviewSource,
    foods: Suggestion[],
    info: string,
    activities: VoiceActivity[] = [],
    meal: MealType | null = null,
  ) {
    const id = Date.now();
    const guess = day === today ? mealForHour(new Date().getHours()) : "lunch";
    setReview({
      id,
      source,
      info,
      foods: toReviewItems(foods, `${source}-${id}`),
      activities,
      meal: meal ?? guess,
      foodsDone: foods.length === 0,
      activitiesDone: activities.length === 0,
    });
    setSaved([]);
  }

  /** Marks one part of the review as saved, and closes the review when nothing is left. */
  function finish(part: "foodsDone" | "activitiesDone", message: string) {
    setSaved((current) => [...current, message]);
    setReview((current) => {
      if (!current) return null;
      const next = { ...current, [part]: true };
      return next.foodsDone && next.activitiesDone ? null : next;
    });
  }

  function openWith(value: Mode) {
    setMode(value);
    setOpen(true);
  }

  function close() {
    setReview(null);
    setSaved([]);
    setOpen(false);
  }

  if (!open) {
    return (
      <section className="glass relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="aurora pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="eyebrow">Log with AI</span>
            <p className="text-xl font-bold">Snap your plate, say what you ate, or scan it.</p>
            <p className="text-muted-foreground text-sm">
              Every dish with portions and macros. You check before it saves.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => openWith("photo")}>
              <Camera /> Snap a meal
            </Button>
            <Button variant="outline" onClick={() => openWith("voice")}>
              <Mic /> Say it
            </Button>
            <Button variant="outline" onClick={() => openWith("barcode")}>
              <ScanBarcode /> Scan
            </Button>
          </div>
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

      {saved.length > 0 && (
        <div role="status" className="flex flex-col gap-1">
          {saved.map((message) => (
            <p key={message} className="text-ok flex items-center gap-2 text-sm font-semibold">
              <CircleCheck className="size-4" aria-hidden /> {message}
            </p>
          ))}
        </div>
      )}

      {review ? (
        <>
          {!review.foodsDone && (
            <FoodReview
              key={review.id}
              initialItems={review.foods}
              day={day}
              defaultMeal={review.meal}
              source={review.source}
              onCancel={() => setReview(null)}
              onSaved={(count, meal) =>
                finish(
                  "foodsDone",
                  `Added ${count} ${count === 1 ? "food" : "foods"} to ${MEAL_LABELS[meal]}.`,
                )
              }
            />
          )}
          {!review.activitiesDone && (
            <ActivityReview
              key={`a-${review.id}`}
              initial={review.activities}
              day={day}
              source={review.source === "coach" ? "coach" : "voice"}
              onSaved={(count) =>
                finish(
                  "activitiesDone",
                  `Added ${count} ${count === 1 ? "activity" : "activities"} to your day.`,
                )
              }
            />
          )}
          {review.foodsDone && (
            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => setReview(null)}>
                Skip the rest
              </Button>
            </div>
          )}
          {review.info && (
            <p className="text-muted-foreground flex items-start gap-1.5 text-xs">
              <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
              {review.info}
            </p>
          )}
        </>
      ) : (
        <>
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
          {mode === "photo" && (
            <PhotoCapture onResult={(items, info) => start("photo", items, info)} />
          )}
          {mode === "barcode" && (
            <BarcodeCapture
              onResult={(suggestion, info) => start("barcode", [suggestion], info)}
              onWantPhoto={() => setMode("photo")}
            />
          )}
          {mode === "voice" && (
            <VoiceCapture
              onResult={(result, info) =>
                start("voice", result.foods, info, result.activities, result.meal)
              }
            />
          )}
        </>
      )}
    </section>
  );
}
