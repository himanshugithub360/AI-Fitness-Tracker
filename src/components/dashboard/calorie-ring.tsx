import { cn } from "@/lib/utils";

const SIZE = 220;
const STROKE = 16;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Calories eaten as a ring around the daily target. Turns red when you go over. */
export function CalorieRing({ eaten, target }: { eaten: number; target: number }) {
  const fraction = target > 0 ? Math.min(1, eaten / target) : 0;
  const remaining = target - eaten;
  const over = target > 0 && remaining < 0;
  const gradientId = over ? "ring-over" : "ring-ok";

  return (
    <div className="relative mx-auto" style={{ width: SIZE, height: SIZE, maxWidth: "100%" }}>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={
          target > 0
            ? `${eaten} of ${target} calories eaten, ${Math.abs(remaining)} ${over ? "over" : "left"}`
            : `${eaten} calories eaten`
        }
        className="-rotate-90"
      >
        <defs>
          <linearGradient id="ring-ok" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--ice)" />
            <stop offset="1" stopColor="var(--ember)" />
          </linearGradient>
          <linearGradient id="ring-over" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--gold)" />
            <stop offset="1" stopColor="var(--destructive)" />
          </linearGradient>
        </defs>
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgb(255 255 255 / 0.08)"
          strokeWidth={STROKE}
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE * fraction} ${CIRCUMFERENCE}`}
          style={{ transition: "stroke-dasharray 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-5xl font-bold tracking-tight tabular-nums">
          {Math.abs(target > 0 ? remaining : eaten).toLocaleString("en-US")}
        </span>
        <span
          className={cn(
            "font-mono text-xs tracking-widest uppercase",
            over ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {target > 0 ? (over ? "kcal over" : "kcal left") : "kcal eaten"}
        </span>
      </div>
    </div>
  );
}
