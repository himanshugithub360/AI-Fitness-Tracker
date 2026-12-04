import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PrimaryCta } from "./header";

const WORDS = ["decoded.", "measured.", "coached.", "rebuilt."];

const STATS = [
  { value: "1 photo", label: "to every dish, portion and macro" },
  { value: "3 ways", label: "to log: snap it, say it, scan it" },
  { value: "0 photos", label: "stored. Your plate is read, then forgotten" },
];

/** Example numbers floating beside the figure, like the app's own dashboard. */
const CALLOUTS = [
  {
    label: "Protein today",
    value: "102",
    unit: "/ 150 g",
    note: "48 g to go",
    className: "top-[24%]",
  },
  {
    label: "Water",
    value: "1.5",
    unit: "/ 2.5 L",
    note: "Two glasses behind",
    className: "top-[46%] right-[-6%]",
  },
  { label: "Streak", value: "12", unit: "days", note: "Longest yet", className: "top-[68%]" },
];

export function Hero() {
  return (
    <section
      id="top"
      data-beat={0}
      className="relative mx-auto flex min-h-svh w-full max-w-6xl items-center px-5 pt-24 pb-16 sm:px-8"
    >
      <div className="flex max-w-xl flex-col gap-7">
        <span className="eyebrow flex items-center gap-2">
          <span className="bg-ok size-2 animate-pulse rounded-full shadow-[0_0_10px_var(--ok)]" />
          AI fitness tracker / Mistral + Gemini
        </span>

        <h1 className="text-5xl leading-[0.98] font-bold sm:text-7xl">
          <span className="sr-only">Your body, decoded.</span>
          <span aria-hidden className="block">
            Your body,
          </span>
          <span aria-hidden className="block h-[1.08em] overflow-hidden">
            <span className="word-roll-track block">
              {[...WORDS, WORDS[0]].map((word, index) => (
                // The gradient goes on each word: on a moving parent it would clip the text.
                <span key={index} className="text-heat block h-[1.08em] w-fit">
                  {word}
                </span>
              ))}
            </span>
          </span>
        </h1>

        <p className="text-muted-foreground max-w-md text-lg leading-relaxed">
          Snap a meal, say what you ate, or scan a barcode. Mistral and Gemini do the counting, and
          an AI coach that knows your day tells you what to do next.
        </p>

        <div className="flex flex-wrap gap-3">
          <PrimaryCta />
          <a
            href="#snap"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-full")}
          >
            See how it works
          </a>
        </div>

        <dl className="border-border/60 grid grid-cols-3 gap-4 border-t pt-6">
          {STATS.map((stat) => (
            <div key={stat.value} className="flex flex-col gap-1">
              <dt className="sr-only">{stat.label}</dt>
              <dd className="font-display text-xl font-bold sm:text-2xl">{stat.value}</dd>
              <dd className="text-muted-foreground text-xs leading-snug sm:text-sm">
                {stat.label}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div
        className="pointer-events-none absolute inset-y-0 right-5 hidden w-[44%] lg:block"
        aria-hidden
      >
        {CALLOUTS.map((callout, index) => (
          <div
            key={callout.label}
            className={cn(
              "glass callout-float absolute right-[68%] flex w-44 flex-col gap-0.5 rounded-2xl px-4 py-3",
              callout.className,
            )}
            style={{ animationDelay: `${index * -2.2}s` }}
          >
            <span className="eyebrow text-[10px]">{callout.label}</span>
            <span className="font-display text-2xl font-bold">
              {callout.value}{" "}
              <small className="text-muted-foreground text-sm font-medium">{callout.unit}</small>
            </span>
            <span className="text-muted-foreground text-xs">{callout.note}</span>
          </div>
        ))}
        <span className="text-muted-foreground/70 absolute right-[6%] bottom-[10%] font-mono text-[10px] tracking-widest uppercase">
          Example data
        </span>
      </div>
    </section>
  );
}
