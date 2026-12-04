import { posterDots } from "@/lib/landing/shapes";

const dots = posterDots(1300);

/**
 * The particle athlete as a flat picture, drawn on the server. It shows instantly, stays for
 * people who prefer less motion or whose device cannot run the 3D scene, and is what search
 * engines and link previews see.
 */
export function Poster() {
  return (
    <div className="absolute inset-0 flex items-center justify-center lg:justify-end lg:pr-[14vw]">
      <svg
        viewBox="0 0 220 360"
        className="h-[70vh] max-h-[700px] w-auto opacity-40 lg:opacity-100"
        role="presentation"
      >
        <defs>
          <radialGradient id="poster-glow" cx="50%" cy="45%" r="55%">
            <stop offset="0" stopColor="var(--ice)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--ice)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="110" cy="170" rx="110" ry="180" fill="url(#poster-glow)" />
        {dots.map((dot, index) => (
          <circle
            key={index}
            cx={(dot.x * 220).toFixed(1)}
            cy={(dot.y * 360).toFixed(1)}
            r={(0.45 + dot.depth * 0.45).toFixed(2)}
            fill={index % 13 === 0 ? "var(--ember)" : "var(--ice)"}
            opacity={(0.25 + dot.depth * 0.55).toFixed(2)}
          />
        ))}
      </svg>
    </div>
  );
}
