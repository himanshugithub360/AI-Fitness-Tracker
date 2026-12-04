import Link from "next/link";
import { Camera, CheckCircle2, Lock, Plus, ScanLine, Smartphone } from "lucide-react";
import { CalorieRing } from "@/components/dashboard/calorie-ring";
import { WeekChart, type WeekBar } from "@/components/dashboard/week-chart";
import { MacroBar } from "@/components/food/day-summary";
import { PrimaryCta } from "./header";

const EXAMPLE_WEEK: WeekBar[] = [
  { day: "mon", label: "Mon", value: 2050, isToday: false },
  { day: "tue", label: "Tue", value: 2310, isToday: false },
  { day: "wed", label: "Wed", value: 1880, isToday: false },
  { day: "thu", label: "Thu", value: 2140, isToday: false },
  { day: "fri", label: "Fri", value: 2420, isToday: false },
  { day: "sat", label: "Sat", value: 1960, isToday: false },
  { day: "sun", label: "Sun", value: 1530, isToday: true },
];

const PRIVACY = [
  {
    icon: Camera,
    title: "Photos are read, then forgotten",
    body: "A meal photo goes to the AI, the dishes come back, and the photo is not stored anywhere.",
  },
  {
    icon: Lock,
    title: "Your log is locked to you",
    body: "Database rules let each account read and change only its own rows, and automated tests try to break that rule.",
  },
  {
    icon: CheckCircle2,
    title: "Nothing is logged behind your back",
    body: "When the coach or a photo suggests an entry, you see it first and tap to save it.",
  },
  {
    icon: Smartphone,
    title: "Form tracking stays on your phone",
    body: "The coming form coach tracks your body in the browser. The camera feed never leaves your device.",
  },
];

const FAQ = [
  {
    q: "Is it free?",
    a: "Yes. Make an account and start logging; there is no card to enter.",
  },
  {
    q: "Does it understand Indian food?",
    a: "Yes. Roti, dal, sabzi, idli, biryani and thali plates are read dish by dish, and you can describe meals in English, Hindi or Hinglish.",
  },
  {
    q: "Which AI does it use?",
    a: "Mistral runs the coach and turns what you say into log entries. Gemini reads meal photos and steps in if Mistral is unavailable.",
  },
  {
    q: "How accurate are the calorie estimates?",
    a: "Photo estimates are a starting point: each dish shows how sure the AI is, and you can change the portion before saving. Barcodes use the label values from Open Food Facts.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. It runs in the browser on your phone or laptop.",
  },
  {
    q: "What is coming next?",
    a: "A weekly body scan that shows which muscles you trained, then a live form coach that counts reps and corrects your form through the camera.",
  },
];

function SectionHeading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="eyebrow">{eyebrow}</span>
      <h2 id={id} className="max-w-2xl text-4xl leading-[1.04] font-bold sm:text-5xl">
        {title}
      </h2>
    </div>
  );
}

function InsideTheApp() {
  return (
    <section
      id="app"
      aria-labelledby="app-title"
      className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-28 sm:px-8"
    >
      <SectionHeading
        id="app-title"
        eyebrow="Inside the app"
        title="One screen tells you where your day stands."
      />
      <div className="reveal grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="glass flex flex-col gap-6 rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Today</span>
            <span className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase">
              Example data
            </span>
          </div>
          <CalorieRing eaten={1530} target={2200} />
          <div className="flex flex-col gap-3">
            <MacroBar label="Protein" value={87} target={150} color="bg-ice" />
            <MacroBar label="Carbs" value={182} target={250} color="bg-gold" />
            <MacroBar label="Fat" value={48} target={70} color="bg-ember" />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="glass flex flex-col gap-4 rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <span className="eyebrow">This week</span>
              <span className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase">
                Example data
              </span>
            </div>
            <WeekChart bars={EXAMPLE_WEEK} target={2200} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: Camera, title: "Snap", body: "Photo of the plate" },
              { icon: Plus, title: "Say", body: "Type or speak it" },
              { icon: ScanLine, title: "Scan", body: "Barcode on the pack" },
            ].map((item) => (
              <div key={item.title} className="glass flex flex-col gap-2 rounded-3xl p-5">
                <item.icon className="text-primary size-5" aria-hidden />
                <span className="font-display text-lg font-bold">{item.title}</span>
                <span className="text-muted-foreground text-sm">{item.body}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  return (
    <section
      id="privacy"
      aria-labelledby="privacy-title"
      className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-28 sm:px-8"
    >
      <SectionHeading
        id="privacy-title"
        eyebrow="Privacy"
        title="What you eat is your business. We built it that way."
      />
      <ul className="reveal grid gap-4 sm:grid-cols-2">
        {PRIVACY.map((item) => (
          <li key={item.title} className="glass flex gap-4 rounded-3xl p-6">
            <item.icon className="text-ice mt-1 size-5 shrink-0" aria-hidden />
            <div className="flex flex-col gap-1.5">
              <h3 className="font-display text-lg font-bold">{item.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{item.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Faq() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-28 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]"
    >
      <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions, answered." />
      <div className="flex flex-col">
        {FAQ.map((item) => (
          <details key={item.q} className="group border-border/60 border-b py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {item.q}
              <Plus
                className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-45"
                aria-hidden
              />
            </summary>
            <p className="text-muted-foreground pt-3 leading-relaxed">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
      <div className="glass relative flex flex-col items-center gap-6 overflow-hidden rounded-[2rem] px-6 py-16 text-center">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--ember)_0%,transparent_60%)] opacity-15"
          aria-hidden
        />
        <h2
          id="cta-title"
          className="relative max-w-xl text-4xl leading-[1.04] font-bold sm:text-5xl"
        >
          Your next meal is the <span className="text-heat">first log.</span>
        </h2>
        <p className="text-muted-foreground relative max-w-md text-lg">
          Set your goal, snap what is on your plate, and let the coach take it from there.
        </p>
        <div className="relative">
          <PrimaryCta />
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-border/40 bg-background relative border-t">
      <div className="text-muted-foreground mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-10 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span>
          <span className="font-display text-foreground font-extrabold">
            APEX<span className="text-ember">.</span>
          </span>{" "}
          AI fitness tracker. Estimates are guidance, not medical advice.
        </span>
        <nav aria-label="Footer" className="flex gap-5">
          <a href="#privacy" className="hover:text-foreground">
            Privacy
          </a>
          <a href="#faq" className="hover:text-foreground">
            FAQ
          </a>
          <Link href="/login" className="hover:text-foreground">
            Log in
          </Link>
          <Link href="/signup" className="hover:text-foreground">
            Sign up
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/** Everything after the scroll story, on a solid background so it reads cleanly. */
export function ProductSections() {
  return (
    <div className="bg-background relative">
      <InsideTheApp />
      <Privacy />
      <Faq />
      <FinalCta />
    </div>
  );
}
