import { ImageResponse } from "next/og";
import { posterDots } from "@/lib/landing/shapes";
import { SITE_TITLE } from "@/lib/site";

export const alt = SITE_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BACKGROUND = "#090b12";
const FOREGROUND = "#eaeef8";
const MUTED = "#8f98b3";
const EMBER = "#ff6a3d";
const ICE = "#82d6ff";

/** The share card: the headline on the left, the particle athlete on the right. */
export default function Image() {
  const dots = posterDots(900);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: `radial-gradient(circle at 78% 40%, #1a2540 0%, ${BACKGROUND} 60%)`,
        color: FOREGROUND,
        padding: 72,
        position: "relative",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 800 }}>
          APEX<span style={{ color: EMBER }}>.</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24, width: 700 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 92, fontWeight: 800 }}>
            <span>Your body,</span>
            <span style={{ color: EMBER }}>decoded.</span>
          </div>
          <div style={{ fontSize: 30, color: MUTED, lineHeight: 1.4 }}>
            Snap a meal, say it or scan it. An AI coach tells you what to do next.
          </div>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 22, color: ICE }}>
          <span>Mistral + Gemini</span>
          <span style={{ color: MUTED }}>/</span>
          <span>Free to start</span>
        </div>
      </div>
      <svg
        width="330"
        height="540"
        viewBox="0 0 220 360"
        style={{ position: "absolute", right: 110, top: 45 }}
      >
        {dots.map((dot, index) => (
          <circle
            key={index}
            cx={(dot.x * 220).toFixed(1)}
            cy={(dot.y * 360).toFixed(1)}
            r={(0.6 + dot.depth * 0.6).toFixed(2)}
            fill={index % 13 === 0 ? EMBER : ICE}
            opacity={(0.3 + dot.depth * 0.6).toFixed(2)}
          />
        ))}
      </svg>
    </div>,
    size,
  );
}
