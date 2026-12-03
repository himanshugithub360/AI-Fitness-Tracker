"use client";

import { useRef, useState, useTransition } from "react";
import { Barcode, Camera, LoaderCircle, Search } from "lucide-react";
import { lookupBarcode } from "@/app/app/food/barcode-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cleanBarcode, isValidBarcode } from "@/lib/barcode/barcode";
import type { Suggestion } from "@/lib/food-review/review";

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

type Detector = { detect: (image: ImageBitmapSource) => Promise<{ rawValue: string }[]> };
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

/**
 * The browser's own barcode reader when it has one (Chrome on Android, Mac and ChromeOS),
 * otherwise a WebAssembly reader served from this site, loaded only when needed.
 */
async function createDetector(): Promise<Detector> {
  const native = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
  if (native) {
    try {
      return new native({ formats: FORMATS });
    } catch {
      // Some browsers expose it but cannot read these formats: use the fallback.
    }
  }
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith(".wasm") ? "/vendor/zxing_reader-3.1.6.wasm" : prefix + path,
    },
  });
  return new BarcodeDetector({ formats: FORMATS as never });
}

/** Photograph a barcode or type its numbers; we look the product up and fill in the label. */
export function BarcodeCapture({
  onResult,
  onWantPhoto,
}: {
  onResult: (suggestion: Suggestion, info: string) => void;
  onWantPhoto: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reading, setReading] = useState(false);
  const [pending, startTransition] = useTransition();
  const cameraInput = useRef<HTMLInputElement>(null);

  function lookUp(value: string) {
    const clean = cleanBarcode(value);
    if (!isValidBarcode(clean)) {
      setError("That does not look like a product barcode. Check the numbers under the bars.");
      setNotFound(false);
      return;
    }
    setError(null);
    setNotFound(false);
    startTransition(async () => {
      try {
        const state = await lookupBarcode(clean);
        if (state.status === "ok") {
          onResult(
            state.suggestion,
            `From the label data in Open Food Facts (barcode ${state.code}). Check the serving size.`,
          );
          setCode("");
        } else {
          setError(state.message);
          setNotFound(Boolean(state.notFound));
        }
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  async function readPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setReading(true);
    setError(null);
    setNotFound(false);
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const detector = await createDetector();
        const found = (await detector.detect(bitmap)).find((result) =>
          isValidBarcode(cleanBarcode(result.rawValue)),
        );
        if (!found) {
          setError("We could not read a barcode in that photo. Get closer, or type the numbers.");
          return;
        }
        const value = cleanBarcode(found.rawValue);
        setCode(value);
        lookUp(value);
      } finally {
        bitmap.close();
      }
    } catch {
      setError("We could not read that photo. Type the numbers under the bars instead.");
    } finally {
      setReading(false);
    }
  }

  const busy = pending || reading;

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
        onChange={readPhoto}
      />
      <Button
        variant="outline"
        size="lg"
        disabled={busy}
        onClick={() => cameraInput.current?.click()}
      >
        {reading ? <LoaderCircle className="animate-spin" /> : <Barcode />}
        {reading ? "Reading the barcode" : "Photograph the barcode"}
      </Button>

      <form
        className="flex flex-col gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          lookUp(code);
        }}
      >
        <Label htmlFor="barcode-code">Or type the numbers under the bars</Label>
        <div className="flex gap-2">
          <Input
            id="barcode-code"
            inputMode="numeric"
            autoComplete="off"
            maxLength={20}
            value={code}
            disabled={busy}
            placeholder="8901063142077"
            onChange={(event) => setCode(event.target.value)}
            className="tabular-nums"
          />
          <Button type="submit" disabled={busy || !code.trim()}>
            {pending ? <LoaderCircle className="animate-spin" /> : <Search />} Look up
          </Button>
        </div>
      </form>

      {error && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-destructive text-sm">{error}</p>
          {notFound && (
            <Button variant="outline" size="sm" onClick={onWantPhoto}>
              <Camera /> Photograph the label
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
