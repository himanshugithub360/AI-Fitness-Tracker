"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, ImageUp, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { snapFood } from "@/app/app/food/snap-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Suggestion } from "@/lib/food-review/review";
import { fitWithin, SNAP_MAX_BYTES, SNAP_MAX_SIDE } from "@/lib/food-snap/image";
import { cn } from "@/lib/utils";

/** Shrinks a photo in the browser to a JPEG under the upload limit. */
export async function shrinkPhoto(file: File): Promise<Blob> {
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

/**
 * Take or choose a meal photo; the AI lists each dish with its portion, calories and
 * macros. The photo is shrunk in the browser and never stored.
 */
export function PhotoCapture({
  onResult,
}: {
  onResult: (suggestions: Suggestion[], info: string) => void;
}) {
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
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
    setError(null);
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file is not a photo.");
      return;
    }
    setPreparing(true);
    setError(null);
    try {
      const small = await shrinkPhoto(file);
      setPhoto(small);
      showPreview(small);
    } catch {
      reset();
      setError("We could not open that photo. Try a JPEG or PNG.");
    } finally {
      setPreparing(false);
    }
  }

  function analyse() {
    if (!photo) return;
    const formData = new FormData();
    formData.set("photo", new File([photo], "meal.jpg", { type: "image/jpeg" }));
    if (note.trim()) formData.set("note", note.trim());
    setError(null);
    startTransition(async () => {
      try {
        const state = await snapFood(formData);
        if (state.status === "ok") {
          const who = state.provider === "gemini" ? "Gemini" : "Mistral";
          const info = `Read by ${who} in ${(state.latencyMs / 1000).toFixed(1)} s${
            state.verified ? ", then double-checked by a second model" : ""
          }. Your photo was not stored.${state.result.notes ? ` ${state.result.notes}` : ""}`;
          onResult(state.result.items, info);
          reset();
          setNote("");
        } else if (state.status === "error") {
          setError(state.message);
        }
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  const busy = pending || preparing;

  return (
    <div className="flex flex-col gap-4">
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

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}

      {photo && (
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
    </div>
  );
}
