"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, ImageUp, LoaderCircle, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";
import { snapFood, type SnapState } from "@/app/app/food/snap-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fitWithin, SNAP_MAX_BYTES, SNAP_MAX_SIDE } from "@/lib/food-snap/image";
import type { ConfidenceLevel, SnapItem } from "@/lib/food-snap/schema";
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

/** Shrinks a photo in the browser to a JPEG under the upload limit. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    for (const [side, quality] of [
      [SNAP_MAX_SIDE, 0.82],
      [SNAP_MAX_SIDE, 0.7],
      [768, 0.7],
    ] as const) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, side);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no canvas");
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= SNAP_MAX_BYTES) return blob;
    }
    throw new Error("too large");
  } finally {
    bitmap.close();
  }
}

function ItemRow({ item }: { item: SnapItem }) {
  return (
    <li className="border-border flex flex-col gap-2 rounded-2xl border bg-white/[.03] px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{item.name}</p>
          <p className="text-muted-foreground text-sm">
            {item.portion}
            {item.grams > 0 && !item.portion.includes(`${item.grams}`) ? ` · ~${item.grams} g` : ""}
          </p>
        </div>
        <p className="font-display shrink-0 text-xl font-bold tabular-nums">
          {item.calories}
          <span className="text-muted-foreground ml-1 text-sm font-medium">kcal</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-muted-foreground font-mono text-xs tabular-nums">
          P {item.proteinG} g · C {item.carbsG} g · F {item.fatG} g
        </span>
        <Badge variant={LEVEL_VARIANT[item.level]} className="ml-auto">
          {LEVEL_LABEL[item.level]} · {Math.round(item.confidence * 100)}%
        </Badge>
      </div>
      {item.macroMismatch && (
        <p className="text-gold text-xs">The macros and calories do not quite match. Check them.</p>
      )}
    </li>
  );
}

/**
 * Snap a meal: take or choose a photo, and the AI lists each dish with its portion,
 * calories and macros. The photo is shrunk in the browser and never stored.
 */
export function FoodSnap() {
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<SnapState>({ status: "idle" });
  const [preparing, setPreparing] = useState(false);
  const [pending, startTransition] = useTransition();
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function showPreview(blob: Blob | null) {
    setPreviewUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return blob ? URL.createObjectURL(blob) : null;
    });
  }

  function reset() {
    setPhoto(null);
    showPreview(null);
    setNote("");
    setState({ status: "idle" });
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setState({ status: "error", message: "That file is not a photo." });
      return;
    }
    setPreparing(true);
    setState({ status: "idle" });
    try {
      const small = await shrinkPhoto(file);
      setPhoto(small);
      showPreview(small);
    } catch {
      setPhoto(null);
      showPreview(null);
      setState({
        status: "error",
        message: "We could not open that photo. Try a JPEG or PNG.",
      });
    } finally {
      setPreparing(false);
    }
  }

  function analyse() {
    if (!photo) return;
    const formData = new FormData();
    formData.set("photo", new File([photo], "meal.jpg", { type: "image/jpeg" }));
    if (note.trim()) formData.set("note", note.trim());
    startTransition(async () => {
      try {
        setState(await snapFood(formData));
      } catch {
        setState({ status: "error", message: "Something went wrong. Please try again." });
      }
    });
  }

  const busy = pending || preparing;

  if (!open) {
    return (
      <section className="glass relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="aurora pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="eyebrow">AI food snap</span>
            <p className="text-xl font-bold">Take a photo, we count the calories.</p>
            <p className="text-muted-foreground text-sm">
              Every dish on the plate, with portions and macros.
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
      aria-labelledby="snap-title"
      className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="text-primary size-5" aria-hidden />
          <h2 id="snap-title" className="text-2xl font-bold">
            Snap a meal
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close"
          onClick={() => {
            reset();
            setOpen(false);
          }}
        >
          <X />
        </Button>
      </div>

      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={choose}
      />
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={choose}
      />

      {previewUrl ? (
        <div className="relative overflow-hidden rounded-2xl border border-white/10">
          {/* A local preview of the shrunk photo, so next/image has nothing to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Your meal"
            className={cn(
              "max-h-80 w-full object-cover transition-opacity",
              pending && "opacity-50",
            )}
          />
          {pending && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/30">
              <LoaderCircle className="size-8 animate-spin" aria-hidden />
              <p className="font-semibold" role="status">
                Reading your plate…
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            variant="outline"
            size="lg"
            disabled={busy}
            onClick={() => cameraInput.current?.click()}
          >
            {preparing ? <LoaderCircle className="animate-spin" /> : <Camera />} Take a photo
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            <ImageUp /> Choose a photo
          </Button>
        </div>
      )}

      {state.status === "error" && (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      )}

      {photo && state.status !== "ok" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="snap-note">Anything the camera cannot see? (optional)</Label>
            <Input
              id="snap-note"
              value={note}
              maxLength={200}
              placeholder="For example: cooked in ghee, 2 rotis under the dal"
              onChange={(event) => setNote(event.target.value)}
              disabled={pending}
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" disabled={pending} onClick={reset}>
              <RotateCcw /> Different photo
            </Button>
            <Button onClick={analyse} disabled={pending}>
              {pending ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
              {pending ? "Reading" : "Count my calories"}
            </Button>
          </div>
        </div>
      )}

      {state.status === "ok" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="eyebrow">On your plate</span>
              <p className="font-display text-4xl font-bold tabular-nums">
                {state.result.totals.calories.toLocaleString("en-US")}
                <span className="text-muted-foreground ml-2 text-lg font-medium">kcal</span>
              </p>
            </div>
            <p className="text-muted-foreground font-mono text-xs tabular-nums">
              P {state.result.totals.proteinG} g · C {state.result.totals.carbsG} g · F{" "}
              {state.result.totals.fatG} g
            </p>
          </div>

          <ul className="flex flex-col gap-2">
            {state.result.items.map((item, index) => (
              <ItemRow key={`${item.name}-${index}`} item={item} />
            ))}
          </ul>

          {state.result.notes && (
            <p className="text-muted-foreground text-sm">{state.result.notes}</p>
          )}
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <ShieldCheck className="size-3.5" aria-hidden />
            Read by {state.provider === "gemini" ? "Gemini" : "Mistral"} in{" "}
            {(state.latencyMs / 1000).toFixed(1)} s
            {state.verified ? ", then double-checked by a second model" : ""}. Your photo was not
            stored.
          </p>

          <div className="flex justify-end">
            <Button variant="outline" onClick={reset}>
              <RotateCcw /> Snap another
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
