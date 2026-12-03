import { cn } from "@/lib/utils";

export type WeekBar = { day: string; label: string; value: number; isToday: boolean };

const WIDTH = 560;
const HEIGHT = 190;
const PAD = { top: 18, bottom: 26, side: 8 };

/** Calories eaten each day for the last week, with the daily target as a dashed line. */
export function WeekChart({ bars, target }: { bars: WeekBar[]; target: number }) {
  const maxValue = Math.max(target * 1.15, ...bars.map((bar) => bar.value), 1);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const slot = (WIDTH - PAD.side * 2) / bars.length;
  const barWidth = Math.min(44, slot * 0.6);
  const y = (value: number) => PAD.top + plotHeight * (1 - value / maxValue);
  const summary = bars.map((bar) => `${bar.label} ${bar.value} calories`).join(", ");

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Calories eaten this week: ${summary}. Target ${target}.`}
        className="h-auto w-full"
      >
        {target > 0 && (
          <g>
            <line
              x1={PAD.side}
              x2={WIDTH - PAD.side}
              y1={y(target)}
              y2={y(target)}
              stroke="currentColor"
              strokeOpacity="0.45"
              strokeDasharray="4 5"
            />
            <text
              x={WIDTH - PAD.side}
              y={y(target) - 6}
              textAnchor="end"
              fontSize="11"
              fill="currentColor"
              fillOpacity="0.6"
              fontFamily="var(--font-code), monospace"
            >
              target {target.toLocaleString("en-US")}
            </text>
          </g>
        )}
        {bars.map((bar, index) => {
          const x = PAD.side + slot * index + (slot - barWidth) / 2;
          const height = Math.max(bar.value > 0 ? 3 : 0, plotHeight * (bar.value / maxValue));
          const over = target > 0 && bar.value > target;
          return (
            <g key={bar.day}>
              <rect
                x={x}
                y={PAD.top + plotHeight - height}
                width={barWidth}
                height={height}
                rx={6}
                fill={bar.isToday ? "var(--ember)" : over ? "var(--gold)" : "var(--ice)"}
                fillOpacity={bar.isToday ? 1 : 0.7}
              />
              {bar.value > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={PAD.top + plotHeight - height - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity="0.75"
                  fontFamily="var(--font-code), monospace"
                >
                  {bar.value}
                </text>
              )}
              <text
                x={x + barWidth / 2}
                y={HEIGHT - 8}
                textAnchor="middle"
                fontSize="12"
                fill="currentColor"
                fillOpacity={bar.isToday ? 1 : 0.6}
                fontWeight={bar.isToday ? 700 : 400}
                fontFamily="var(--font-code), monospace"
              >
                {bar.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className={cn("sr-only")}>{summary}</figcaption>
    </figure>
  );
}
