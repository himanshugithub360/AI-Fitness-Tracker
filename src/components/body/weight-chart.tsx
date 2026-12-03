import { kgToLb, type Units } from "@/lib/nutrition/targets";
import { weightUnitLabel } from "@/lib/metrics/metrics";

type Point = { day: string; kg: number };

const WIDTH = 600;
const HEIGHT = 200;
const PAD = { left: 44, right: 16, top: 16, bottom: 28 };

const shortDay = (day: string) => {
  const [, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2026, month - 1, date)));
};

/** A line of the person's weight over time, with an optional target line. Drawn to scale. */
export function WeightChart({
  points,
  targetKg,
  units,
}: {
  points: Point[];
  targetKg?: number | null;
  units: Units;
}) {
  const convert = (kg: number) => (units === "imperial" ? kgToLb(kg) : kg);
  const values = points.map((p) => convert(p.kg));
  const target = targetKg ? convert(targetKg) : null;

  if (points.length < 2) {
    return (
      <p className="border-border text-muted-foreground rounded-2xl border border-dashed p-6 text-center text-sm">
        Log your weight on two different days to see a trend line.
      </p>
    );
  }

  const all = target === null ? values : [...values, target];
  const rawMin = Math.min(...all);
  const rawMax = Math.max(...all);
  const spread = Math.max(rawMax - rawMin, 1);
  const min = rawMin - spread * 0.15;
  const max = rawMax + spread * 0.15;

  const x = (index: number) =>
    PAD.left + (index / (points.length - 1)) * (WIDTH - PAD.left - PAD.right);
  const y = (value: number) =>
    PAD.top + (1 - (value - min) / (max - min)) * (HEIGHT - PAD.top - PAD.bottom);

  const line = values
    .map(
      (value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`,
    )
    .join(" ");
  const ticks = [min + (max - min) * 0.1, (min + max) / 2, max - (max - min) * 0.1];
  const unit = weightUnitLabel(units);
  const last = values[values.length - 1];
  const first = values[0];

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Weight from ${first.toFixed(1)} ${unit} on ${shortDay(points[0].day)} to ${last.toFixed(1)} ${unit} on ${shortDay(points[points.length - 1].day)}`}
        className="h-auto w-full"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="currentColor"
              strokeOpacity="0.1"
            />
            <text
              x={PAD.left - 8}
              y={y(tick) + 4}
              textAnchor="end"
              fontSize="11"
              fill="currentColor"
              fillOpacity="0.55"
              fontFamily="var(--font-code), monospace"
            >
              {tick.toFixed(1)}
            </text>
          </g>
        ))}
        {target !== null && (
          <g>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(target)}
              y2={y(target)}
              stroke="var(--gold)"
              strokeDasharray="5 5"
              strokeWidth="1.5"
            />
            <text
              x={WIDTH - PAD.right}
              y={y(target) - 6}
              textAnchor="end"
              fontSize="11"
              fill="var(--gold)"
              fontFamily="var(--font-code), monospace"
            >
              target {target.toFixed(1)}
            </text>
          </g>
        )}
        <path
          d={line}
          fill="none"
          stroke="var(--ice)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {values.map((value, index) => (
          <circle
            key={points[index].day}
            cx={x(index)}
            cy={y(value)}
            r={index === values.length - 1 ? 5 : 3}
            fill={index === values.length - 1 ? "var(--ember)" : "var(--ice)"}
          />
        ))}
        <text
          x={PAD.left}
          y={HEIGHT - 8}
          fontSize="11"
          fill="currentColor"
          fillOpacity="0.55"
          fontFamily="var(--font-code), monospace"
        >
          {shortDay(points[0].day)}
        </text>
        <text
          x={WIDTH - PAD.right}
          y={HEIGHT - 8}
          textAnchor="end"
          fontSize="11"
          fill="currentColor"
          fillOpacity="0.55"
          fontFamily="var(--font-code), monospace"
        >
          {shortDay(points[points.length - 1].day)}
        </text>
      </svg>
      <figcaption className="sr-only">
        {points.map((p, i) => `${shortDay(p.day)}: ${values[i].toFixed(1)} ${unit}`).join(". ")}
      </figcaption>
    </figure>
  );
}
