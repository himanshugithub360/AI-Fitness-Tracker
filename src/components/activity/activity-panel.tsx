"use client";

import { useActionState, useState } from "react";
import { LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { addActivity, deleteActivity, updateActivity } from "@/app/app/activity/actions";
import { FormMessage } from "@/components/auth/form-parts";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_MINUTES,
  QUICK_ACTIVITIES,
  estimateBurn,
  type ActivityEntry,
} from "@/lib/activity/catalog";
import { initialFormState, type FormState } from "@/lib/auth/form-state";

type Draft = { name: string; met?: number } | null;

function ActivityForm({
  mode,
  day,
  weightKg,
  entry,
  preset,
  onDone,
}: {
  mode: "add" | "edit";
  day: string;
  weightKg: number;
  entry?: ActivityEntry;
  preset?: { name: string; met?: number };
  onDone: () => void;
}) {
  const [name, setName] = useState(entry?.name ?? preset?.name ?? "");
  const [minutes, setMinutes] = useState(String(entry?.duration_min ?? DEFAULT_MINUTES));
  const [calorieText, setCalorieText] = useState(entry ? String(entry.calories_burned) : "");
  // Until the person types their own number, the calories follow the minutes.
  const [calorieTouched, setCalorieTouched] = useState(Boolean(entry));
  const met = preset?.met;

  const estimated = met ? String(estimateBurn(met, weightKg, Number(minutes))) : "";
  const calories = calorieTouched || !met ? calorieText : estimated;

  const [state, formAction] = useActionState(async (previous: FormState, formData: FormData) => {
    const result = await (mode === "add" ? addActivity : updateActivity)(previous, formData);
    if (result.message) onDone();
    return result;
  }, initialFormState);

  return (
    <form
      action={formAction}
      noValidate
      className="border-border flex flex-col gap-4 rounded-2xl border bg-white/[.03] p-4"
    >
      <input type="hidden" name="day" value={day} />
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <FormMessage state={state} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="act-name">Activity</Label>
        <Input
          id="act-name"
          name="name"
          autoComplete="off"
          autoFocus
          value={name}
          placeholder="Evening walk"
          aria-invalid={state.fieldErrors?.name ? true : undefined}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="act-minutes">Minutes</Label>
          <Input
            id="act-minutes"
            name="minutes"
            inputMode="numeric"
            autoComplete="off"
            value={minutes}
            aria-invalid={state.fieldErrors?.minutes ? true : undefined}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="act-calories">Calories burned</Label>
          <Input
            id="act-calories"
            name="calories"
            inputMode="decimal"
            autoComplete="off"
            value={calories}
            placeholder="0"
            aria-invalid={state.fieldErrors?.calories ? true : undefined}
            onChange={(event) => {
              setCalorieText(event.target.value);
              setCalorieTouched(true);
            }}
          />
        </div>
      </div>
      {met && !calorieTouched && (
        <p className="text-muted-foreground text-sm">
          Estimated from your weight and the time. Type your own number to change it.
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Saving">
          {mode === "add" ? "Add activity" : "Save changes"}
        </SubmitButton>
      </div>
    </form>
  );
}

function DeleteButton({ name }: { name: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="ghost"
      size="icon-sm"
      disabled={pending}
      aria-label={`Delete ${name}`}
    >
      {pending ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
    </Button>
  );
}

function EntryRow({
  entry,
  day,
  weightKg,
}: {
  entry: ActivityEntry;
  day: string;
  weightKg: number;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <ActivityForm
        mode="edit"
        day={day}
        weightKg={weightKg}
        entry={entry}
        onDone={() => setEditing(false)}
      />
    );
  }

  return (
    <li className="border-border flex items-center gap-3 rounded-2xl border bg-white/[.03] py-2.5 pr-2 pl-4">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{entry.name}</p>
        <p className="text-muted-foreground font-mono text-xs">{entry.duration_min} min</p>
      </div>
      <span className="font-display text-xl font-bold tabular-nums">
        {Math.round(entry.calories_burned)}
      </span>
      <span className="text-muted-foreground -ml-2 font-mono text-xs">kcal</span>
      <div className="flex">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setEditing(true)}
          aria-label={`Edit ${entry.name}`}
        >
          <Pencil />
        </Button>
        <form action={deleteActivity}>
          <input type="hidden" name="id" value={entry.id} />
          <DeleteButton name={entry.name} />
        </form>
      </div>
    </li>
  );
}

/** Quick-add buttons, the add form, and the day's activities. */
export function ActivityPanel({
  entries,
  day,
  weightKg,
}: {
  entries: ActivityEntry[];
  day: string;
  weightKg: number;
}) {
  const [draft, setDraft] = useState<Draft>(null);
  // Changing the preset remounts the form, so its fields start fresh.
  const [formKey, setFormKey] = useState(0);

  function open(next: NonNullable<Draft>) {
    setDraft(next);
    setFormKey((key) => key + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="quick-title" className="glass flex flex-col gap-4 rounded-3xl p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="quick-title" className="text-2xl font-bold">
            Add activity
          </h2>
          <Button type="button" variant="outline" size="sm" onClick={() => open({ name: "" })}>
            <Plus /> Custom
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIVITIES.map((activity) => (
            <button
              key={activity.id}
              type="button"
              onClick={() => open({ name: activity.name, met: activity.met })}
              className="border-border hover:border-ring/60 focus-visible:ring-ring/50 rounded-full border bg-white/[.04] px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3"
            >
              {activity.name}
            </button>
          ))}
        </div>
        {draft && (
          <ActivityForm
            key={formKey}
            mode="add"
            day={day}
            weightKg={weightKg}
            preset={draft}
            onDone={() => setDraft(null)}
          />
        )}
      </section>

      <section aria-labelledby="log-title" className="glass flex flex-col gap-4 rounded-3xl p-5">
        <h2 id="log-title" className="text-2xl font-bold">
          Logged
        </h2>
        {entries.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing logged yet. Tap an activity above.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} day={day} weightKg={weightKg} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
