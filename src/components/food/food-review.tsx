"use client";

import { useState, useTransition } from "react";
import { Check, LoaderCircle, Minus, Plus, Trash2 } from "lucide-react";
import { addFoodItems } from "@/app/app/food/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FACTOR_STEP,
  MAX_FACTOR,
  MIN_FACTOR,
  portionLabel,
  rescale,
  reviewTotals,
  toSaveItems,
  type NumberField,
  type ReviewItem,
  type ReviewSource,
} from "@/lib/food-review/review";
import { MEAL_LABELS, MEAL_TYPES, type MealType } from "@/lib/food/meals";
import type { ConfidenceLevel } from "@/lib/food-snap/schema";
import { cn } from "@/lib/utils";

const LEVEL_LABEL: Record<ConfidenceLevel, string> = {
  high: "Sure",
  medium: "Fairly sure",
  low: "Check this",
};
const LEVEL_VARIANT: Record<ConfidenceLevel, "success" | "gold" | "destructive"> = {
  high: "success",
  medium: "gold",
  low: "destructive",
};

const FIELDS: { field: NumberField; label: string; unit: string }[] = [
  { field: "calories", label: "Calories", unit: "kcal" },
  { field: "proteinG", label: "Protein", unit: "g" },
  { field: "carbsG", label: "Carbs", unit: "g" },
  { field: "fatG", label: "Fat", unit: "g" },
];

function ItemCard({
  item,
  onChange,
  onRemove,
  disabled,
}: {
  item: ReviewItem;
  onChange: (item: ReviewItem) => void;
  onRemove: () => void;
  disabled: boolean;
}) {
  const nameId = `${item.key}-name`;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-white/[.03] p-4",
        item.level === "low" ? "border-destructive/50" : "border-border",
      )}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={nameId} className="sr-only">
            Food name
          </label>
          <Input
            id={nameId}
            value={item.name}
            maxLength={200}
            disabled={disabled}
            onChange={(event) => onChange({ ...item, name: event.target.value })}
            className="h-9 font-semibold"
          />
          {item.level && item.confidence !== null && (
            <Badge variant={LEVEL_VARIANT[item.level]} className="self-start">
              {LEVEL_LABEL[item.level]} · {Math.round(item.confidence * 100)}%
            </Badge>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${item.name || "this item"}`}
          disabled={disabled}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">{portionLabel(item) || "1 serving"}</p>
        <div className="flex items-center gap-1" role="group" aria-label="Portion size">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Smaller portion"
            disabled={disabled || item.factor <= MIN_FACTOR}
            onClick={() => onChange(rescale(item, item.factor - FACTOR_STEP))}
          >
            <Minus />
          </Button>
          <span className="w-14 text-center font-mono text-sm tabular-nums" aria-live="polite">
            {item.factor}×
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Bigger portion"
            disabled={disabled || item.factor >= MAX_FACTOR}
            onClick={() => onChange(rescale(item, item.factor + FACTOR_STEP))}
          >
            <Plus />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {FIELDS.map(({ field, label, unit }) => {
          const id = `${item.key}-${field}`;
          return (
            <div key={field} className="flex min-w-0 flex-col gap-1">
              <label
                htmlFor={id}
                className="text-muted-foreground truncate font-mono text-[10px] tracking-widest uppercase"
              >
                {label} <span className="normal-case">{unit}</span>
              </label>
              <Input
                id={id}
                inputMode="decimal"
                autoComplete="off"
                value={item[field]}
                disabled={disabled}
                onChange={(event) => onChange({ ...item, [field]: event.target.value })}
                className="h-9 px-2 tabular-nums"
              />
            </div>
          );
        })}
      </div>
      {item.macroMismatch && (
        <p className="text-gold text-xs">The macros and calories do not quite match. Check them.</p>
      )}
    </li>
  );
}

/**
 * Editable cards for AI suggestions. The person can rename, resize, correct or remove
 * each one, pick the meal, and then save them all to the log in one go.
 */
export function FoodReview({
  initialItems,
  day,
  defaultMeal,
  source,
  onSaved,
  onCancel,
}: {
  initialItems: ReviewItem[];
  day: string;
  defaultMeal: MealType;
  source: ReviewSource;
  onSaved: (count: number, meal: MealType) => void;
  onCancel: () => void;
}) {
  const [items, setItems] = useState(initialItems);
  const [meal, setMeal] = useState<MealType>(defaultMeal);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const totals = reviewTotals(items);

  function save() {
    const checked = toSaveItems(items);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await addFoodItems({ day, meal, source, items: checked.items });
        if (result.ok) onSaved(result.count, meal);
        else setError(result.error);
      } catch {
        setError("We could not save those. Please try again.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow">Check and save</span>
          <p className="font-display text-4xl font-bold tabular-nums">
            {totals.calories.toLocaleString("en-US")}
            <span className="text-muted-foreground ml-2 text-lg font-medium">kcal</span>
          </p>
        </div>
        <p className="text-muted-foreground font-mono text-xs tabular-nums">
          P {totals.proteinG} g · C {totals.carbsG} g · F {totals.fatG} g
        </p>
      </div>

      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((item, index) => (
            <ItemCard
              key={item.key}
              item={item}
              disabled={pending}
              onChange={(next) =>
                setItems((current) => current.map((old, i) => (i === index ? next : old)))
              }
              onRemove={() => setItems((current) => current.filter((_, i) => i !== index))}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Nothing left to save.</p>
      )}

      {/* Buttons, not a dropdown: React resets a native dropdown after a failed save. */}
      <div role="group" aria-label="Meal" className="flex flex-col gap-1.5">
        <span className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
          Meal
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {MEAL_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={meal === type}
              disabled={pending}
              onClick={() => setMeal(type)}
              className={cn(
                "focus-visible:ring-ring/50 h-10 rounded-xl border text-sm font-semibold transition-colors outline-none focus-visible:ring-3",
                meal === type
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border text-muted-foreground hover:border-ring/50 hover:text-foreground bg-white/[.03]",
              )}
            >
              {MEAL_LABELS[type]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={save} disabled={pending || items.length === 0}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Check />}
          {pending
            ? "Saving"
            : `Add ${items.length} ${items.length === 1 ? "item" : "items"} to ${MEAL_LABELS[meal]}`}
        </Button>
      </div>
    </div>
  );
}
