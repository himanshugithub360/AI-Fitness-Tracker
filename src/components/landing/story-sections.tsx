import { Barcode, Check, Droplets, Mic, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** One chapter of the scroll story. The particles take this chapter's shape behind it. */
function Beat({
  id,
  index,
  eyebrow,
  title,
  lead,
  soon,
  children,
}: {
  id: string;
  index: number;
  eyebrow: string;
  title: React.ReactNode;
  lead: string;
  soon?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section
      id={id}
      data-beat={index}
      aria-labelledby={`${id}-title`}
      className="mx-auto flex min-h-[125svh] w-full max-w-6xl items-center px-5 py-24 sm:px-8"
    >
      <div className="reveal flex max-w-md flex-col gap-5">
        <span className="eyebrow flex items-center gap-2">
          {eyebrow}
          {soon && (
            <span className="border-gold/40 text-gold rounded-full border px-2 py-0.5 text-[10px]">
              Coming soon
            </span>
          )}
        </span>
        <h2 id={`${id}-title`} className="text-4xl leading-[1.02] font-bold sm:text-6xl">
          {title}
        </h2>
        <p className="text-muted-foreground text-lg leading-relaxed">{lead}</p>
        {children}
      </div>
    </section>
  );
}

function Chip({ children, tone = "ice" }: { children: React.ReactNode; tone?: "ice" | "ember" }) {
  return (
    <span
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-semibold",
        tone === "ice" ? "border-ice/30 text-ice" : "border-ember/40 text-ember",
      )}
    >
      {children}
    </span>
  );
}

const SNAP_ITEMS = [
  { name: "Roti", portion: "2 rotis", kcal: 240, confidence: "Sure" },
  { name: "Dal tadka", portion: "1 katori", kcal: 180, confidence: "Sure" },
  { name: "Jeera rice", portion: "1 cup", kcal: 205, confidence: "Fairly sure" },
];

export function StorySections() {
  return (
    <>
      <Beat
        id="snap"
        index={1}
        eyebrow="01 / Food Snap"
        title={
          <>
            Point. Shoot.
            <br />
            Logged.
          </>
        }
        lead="Gemini finds every dish on the plate and estimates the portion. When it is unsure, a second model double-checks. You fix anything before it saves."
      >
        <div className="glass flex flex-col gap-3 rounded-3xl p-5">
          <div className="flex items-baseline justify-between">
            <span className="eyebrow">Check and save</span>
            <span className="font-display text-2xl font-bold">
              625 <small className="text-muted-foreground text-sm font-medium">kcal</small>
            </span>
          </div>
          <ul className="flex flex-col gap-2 text-sm">
            {SNAP_ITEMS.map((item) => (
              <li
                key={item.name}
                className="border-border/60 flex items-center justify-between gap-3 border-t pt-2"
              >
                <span>
                  <span className="font-semibold">{item.name}</span>{" "}
                  <span className="text-muted-foreground">{item.portion}</span>
                </span>
                <span className="text-muted-foreground flex items-center gap-3 tabular-nums">
                  <span className="text-ok text-xs">{item.confidence}</span>
                  {item.kcal}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs">Example reading of a lunch plate.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip>Multi-dish plates</Chip>
          <Chip>Portion sizes</Chip>
          <Chip>Confidence per dish</Chip>
          <Chip tone="ember">Indian food</Chip>
        </div>
      </Beat>

      <Beat
        id="voice"
        index={2}
        eyebrow="02 / Voice and barcode"
        title={
          <>
            Say it.
            <br />
            Or scan it.
          </>
        }
        lead="Talk the way you talk, in English, Hindi or Hinglish. Packaged food? Photograph the barcode and the label data fills in."
      >
        <div className="glass flex flex-col gap-3 rounded-3xl p-5 text-sm">
          <p className="flex items-start gap-2">
            <Mic className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="italic">
              &ldquo;Subah 2 aloo paratha aur ek cup chai, phir 45 minute cricket khela.&rdquo;
            </span>
          </p>
          <ul className="flex flex-col gap-1.5">
            {[
              ["Aloo paratha, 2", "Breakfast", "480 kcal"],
              ["Tea with milk, 1 cup", "Breakfast", "50 kcal"],
              ["Cricket, 45 min", "Activity", "281 kcal burned"],
            ].map(([name, where, kcal]) => (
              <li
                key={name}
                className="border-border/60 flex justify-between gap-3 border-t pt-1.5"
              >
                <span className="font-semibold">{name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {where} · {kcal}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <Barcode className="size-4" aria-hidden /> Barcode data from Open Food Facts, the free
          open food database.
        </p>
      </Beat>

      <Beat
        id="coach"
        index={3}
        eyebrow="03 / AI Coach"
        title={
          <>
            A coach that
            <br />
            knows your day.
          </>
        }
        lead="It sees what you ate, how you moved and your targets, and remembers what matters, like being vegetarian. When it suggests logging something, you tap to approve."
      >
        <div className="flex flex-col gap-2.5 text-sm">
          <p className="bg-primary text-primary-foreground max-w-[85%] self-end rounded-3xl rounded-br-md px-4 py-2.5">
            How am I doing today? I drank 2 glasses of water.
          </p>
          <div className="glass max-w-[92%] rounded-3xl rounded-bl-md px-4 py-3 leading-relaxed">
            You are at <strong>1,530 kcal</strong> with <strong>63 g of protein</strong> still to
            go. A bowl of curd and a handful of peanuts would close most of that gap.
          </div>
          <div className="glass flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <span className="flex items-center gap-2 font-semibold">
              <Droplets className="text-primary size-4" aria-hidden /> Add 500 ml of water?
            </span>
            <span className="bg-primary text-primary-foreground rounded-full px-3 py-1 text-xs font-semibold">
              Add water
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip tone="ember">Mistral: chat and actions</Chip>
          <Chip>Gemini: photos and backup</Chip>
        </div>
      </Beat>

      <Beat
        id="scan"
        index={4}
        soon
        eyebrow="04 / Body scan"
        title={
          <>
            Every muscle,
            <br />
            scored weekly.
          </>
        }
        lead="A 3D model of you that glows where you trained this week, so the muscles you skip are obvious. Your coach plans around them."
      >
        <div className="glass flex flex-col gap-2.5 rounded-3xl p-5" role="list">
          {[
            ["Chest", 90],
            ["Arms", 70],
            ["Shoulders", 65],
            ["Core", 35],
            ["Legs", 15],
          ].map(([name, value]) => (
            <div
              key={name}
              role="listitem"
              className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3 text-sm"
            >
              <span>{name}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <span
                  className="from-ice via-gold to-ember block h-full rounded-full bg-linear-to-r"
                  style={{ width: `${value}%` }}
                />
              </span>
              <span className="text-muted-foreground text-right tabular-nums">{value}%</span>
            </div>
          ))}
          <p className="text-muted-foreground pt-1 text-xs">
            Example week. Legs are behind, so the coach adds two squat days.
          </p>
        </div>
      </Beat>

      <Beat
        id="form"
        index={5}
        soon
        eyebrow="05 / Live form coach"
        title={
          <>
            A coach that
            <br />
            watches your form.
          </>
        }
        lead="Your camera becomes a motion tracker. It counts reps, scores depth and calls out cues while you move."
      >
        <ul className="flex flex-col gap-2 text-sm">
          {[
            "33 body points tracked in your browser",
            "Reps, depth and tempo for squats, push-ups and more",
            "Spoken cues like “chest up” mid-set",
          ].map((line) => (
            <li key={line} className="flex items-start gap-2">
              <Check className="text-ok mt-0.5 size-4 shrink-0" aria-hidden /> {line}
            </li>
          ))}
          <li className="flex items-start gap-2">
            <ShieldCheck className="text-ice mt-0.5 size-4 shrink-0" aria-hidden />
            Tracking runs on your device. No video ever leaves it.
          </li>
        </ul>
      </Beat>
    </>
  );
}
