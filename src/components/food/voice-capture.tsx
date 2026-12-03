"use client";

import { useRef, useState, useTransition } from "react";
import { LoaderCircle, Mic, Sparkles, Square } from "lucide-react";
import { parseSpokenLog } from "@/app/app/food/voice-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MAX_SPOKEN_CHARS, type VoiceResult } from "@/lib/voice/parse";
import { cn } from "@/lib/utils";

// The Web Speech API is not in TypeScript's DOM types everywhere, so describe the part we use.
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "हिन्दी" },
] as const;

const MIC_ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in your browser, or type instead.",
  "service-not-allowed": "Speech recognition is blocked in this browser. Type instead.",
  "no-speech": "We did not hear anything. Try again, a little closer to the mic.",
  "audio-capture": "No microphone was found. Type instead.",
  network: "Speech recognition needs an internet connection. Type instead.",
};

/**
 * Say (or type) what you ate and did. The browser turns speech into text, so no audio
 * leaves the device; only the text goes to the AI.
 */
export function VoiceCapture({
  onResult,
}: {
  onResult: (result: VoiceResult, info: string) => void;
}) {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<(typeof LANGUAGES)[number]["code"]>("en-IN");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const recognition = useRef<Recognition | null>(null);
  // Checked at render: this panel only appears after a tap, so it never renders on the server.
  const Speech = recognitionConstructor();

  function listen() {
    if (!Speech) return;
    setError(null);
    const r = new Speech();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (event) => {
      let finalText = "";
      let partial = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else partial += result[0].transcript;
      }
      if (finalText) {
        setText((current) =>
          `${current}${current && !current.endsWith(" ") ? " " : ""}${finalText.trim()}`.slice(
            0,
            MAX_SPOKEN_CHARS,
          ),
        );
      }
      setInterim(partial);
    };
    r.onerror = (event) => {
      if (event.error !== "aborted") {
        setError(MIC_ERRORS[event.error] ?? "Speech recognition stopped. Type instead.");
      }
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
      recognition.current = null;
    };
    recognition.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setError("Could not start the microphone. Type instead.");
    }
  }

  function stop() {
    recognition.current?.stop();
  }

  function understand() {
    stop();
    const spoken = text.trim();
    if (!spoken) {
      setError("Say or type what you ate or did.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const state = await parseSpokenLog(spoken);
        if (state.status === "ok") {
          const who = state.provider === "gemini" ? "Gemini" : "Mistral";
          onResult(
            state.result,
            `Understood by ${who} in ${(state.latencyMs / 1000).toFixed(1)} s. Only the text was sent, never audio.${
              state.result.notes ? ` ${state.result.notes}` : ""
            }`,
          );
          setText("");
        } else {
          setError(state.message);
        }
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {Speech ? (
        <div className="flex flex-col items-center gap-3 py-2">
          <button
            type="button"
            onClick={listening ? stop : listen}
            disabled={pending}
            aria-pressed={listening}
            aria-label={listening ? "Stop listening" : "Start speaking"}
            className={cn(
              "focus-visible:ring-ring/50 relative flex size-20 items-center justify-center rounded-full border transition-all outline-none focus-visible:ring-4 disabled:opacity-50",
              listening
                ? "border-primary bg-primary text-primary-foreground shadow-primary/60 shadow-[0_0_40px_-4px]"
                : "border-border hover:border-primary/60 bg-white/[.05]",
            )}
          >
            {listening && (
              <span
                className="bg-primary/30 absolute inset-0 animate-ping rounded-full"
                aria-hidden
              />
            )}
            {listening ? <Square className="relative size-7" /> : <Mic className="size-8" />}
          </button>
          <p className="text-muted-foreground text-sm" role="status">
            {listening ? "Listening… tap to stop" : "Tap and say what you ate or did"}
          </p>
          <div role="group" aria-label="Language" className="flex gap-1.5">
            {LANGUAGES.map((option) => (
              <button
                key={option.code}
                type="button"
                aria-pressed={lang === option.code}
                disabled={listening || pending}
                onClick={() => setLang(option.code)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  lang === option.code
                    ? "border-primary bg-primary/10"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          Voice input is not available in this browser, so type what you ate or did.
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="voice-text">
          {Speech ? "What we heard (you can edit it)" : "What did you eat or do?"}
        </Label>
        <textarea
          id="voice-text"
          value={interim ? `${text} ${interim}`.trim() : text}
          readOnly={listening}
          maxLength={MAX_SPOKEN_CHARS}
          rows={3}
          disabled={pending}
          placeholder="2 roti, dal and a glass of milk for lunch, and I walked for 30 minutes"
          onChange={(event) => setText(event.target.value)}
          className="border-input focus-visible:border-ring focus-visible:ring-ring/50 placeholder:text-muted-foreground min-h-20 w-full rounded-xl border bg-white/[.03] px-3 py-2 text-base outline-none focus-visible:ring-3 disabled:opacity-50 md:text-sm"
        />
      </div>

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button onClick={understand} disabled={pending || (!text.trim() && !interim)}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
          {pending ? "Understanding" : "Turn into entries"}
        </Button>
      </div>
    </div>
  );
}
