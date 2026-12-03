"use client";

import { useActionState, useState } from "react";
import { deleteAccount, updateProfile } from "@/app/app/profile/actions";
import { FormMessage } from "@/components/auth/form-parts";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialFormState } from "@/lib/auth/form-state";
import { cn } from "@/lib/utils";

export function ProfileForm({
  displayName,
  units,
  timezone,
  timezones,
}: {
  displayName: string;
  units: "metric" | "imperial";
  timezone: string;
  timezones: string[];
}) {
  const [state, action] = useActionState(updateProfile, initialFormState);
  const [name, setName] = useState(displayName);
  const [chosenUnits, setChosenUnits] = useState(units);
  const [zone, setZone] = useState(timezone);

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormMessage state={state} />
      <input type="hidden" name="units" value={chosenUnits} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-name">Name</Label>
        <Input
          id="profile-name"
          name="displayName"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div role="group" aria-label="Units" className="flex flex-col gap-1.5">
        <span className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
          Units
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ["metric", "Metric (cm, kg)"],
              ["imperial", "Imperial (ft, lb)"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={chosenUnits === value}
              onClick={() => setChosenUnits(value)}
              className={cn(
                "focus-visible:ring-ring/50 h-11 rounded-xl border text-sm font-semibold transition-colors outline-none focus-visible:ring-3",
                chosenUnits === value
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border text-muted-foreground hover:border-ring/50 hover:text-foreground bg-white/[.03]",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-timezone">Timezone</Label>
        <Input
          id="profile-timezone"
          name="timezone"
          list="timezone-options"
          autoComplete="off"
          value={zone}
          onChange={(event) => setZone(event.target.value)}
          aria-invalid={state.fieldErrors?.timezone ? true : undefined}
        />
        <datalist id="timezone-options">
          {timezones.map((tz) => (
            <option key={tz} value={tz} />
          ))}
        </datalist>
        <p className="text-muted-foreground text-sm">
          Your days start and end at midnight in this timezone.
        </p>
      </div>

      <div className="flex justify-end">
        <SubmitButton pendingLabel="Saving">Save changes</SubmitButton>
      </div>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, initialFormState);
  const [confirm, setConfirm] = useState("");

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <FormMessage state={state} />
      <p className="text-muted-foreground text-sm">
        This permanently deletes your account, your plan and every food, activity and body entry. It
        cannot be undone. Download your data first if you want to keep it.
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
        <Input
          id="delete-confirm"
          name="confirm"
          autoComplete="off"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </div>
      <div className="flex justify-end">
        <SubmitButton
          variant="destructive"
          disabled={confirm.trim() !== "DELETE"}
          pendingLabel="Deleting"
        >
          Delete my account
        </SubmitButton>
      </div>
    </form>
  );
}
