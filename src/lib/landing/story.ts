import type { ShapeName } from "./shapes";

/**
 * The beats of the scroll story, in page order. Each beat is a section of the landing page
 * marked with data-beat, and the particles take this shape while it is on screen.
 */
export const BEATS: { id: string; shape: ShapeName; heat: number }[] = [
  { id: "top", shape: "body", heat: 0 },
  { id: "snap", shape: "plate", heat: 0 },
  { id: "voice", shape: "bars", heat: 0 },
  { id: "coach", shape: "chat", heat: 0 },
  { id: "scan", shape: "body", heat: 1 },
  { id: "form", shape: "skeleton", heat: 0 },
];

export const SHAPE_ORDER: ShapeName[] = ["body", "plate", "bars", "chat", "skeleton"];

/**
 * Shared, mutable state written by the page (scroll, pointer) and read by the 3D scene every
 * frame. A plain object on purpose: updating React state 60 times a second would re-render.
 */
export const story = {
  /** Beat index plus how far through it the reader is, for example 2.4. */
  value: 0,
  /** 1 while the story is on screen, fading to 0 after the last beat. */
  fade: 1,
  /** Pointer position, -1 to 1 on each axis. */
  pointerX: 0,
  pointerY: 0,
};

export type SectionBox = { top: number; height: number };

/**
 * Where the reader is in the story, from the sections' boxes relative to the viewport.
 * The reading line is the middle of the screen.
 */
export function storyPosition(sections: SectionBox[], viewportHeight: number) {
  const line = viewportHeight / 2;
  if (sections.length === 0) return { value: 0, fade: 1 };

  const first = sections[0];
  if (line < first.top) return { value: 0, fade: 1 };

  for (let i = 0; i < sections.length; i++) {
    const { top, height } = sections[i];
    if (line >= top && line < top + height) {
      return { value: i + (line - top) / Math.max(1, height), fade: 1 };
    }
  }

  const last = sections[sections.length - 1];
  const past = line - (last.top + last.height);
  return {
    value: sections.length - 1 + 0.999,
    fade: Math.max(0, 1 - past / Math.max(1, viewportHeight * 0.6)),
  };
}

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/**
 * Which two shapes to blend and how far. A shape holds still for most of its section and
 * morphs into the next one as the section scrolls away.
 */
export function beatMix(value: number) {
  const last = BEATS.length - 1;
  const index = Math.min(last, Math.max(0, Math.floor(value)));
  const next = Math.min(last, index + 1);
  const mix = index === next ? 0 : smoothstep(0.6, 0.98, value - index);
  return {
    from: SHAPE_ORDER.indexOf(BEATS[index].shape),
    to: SHAPE_ORDER.indexOf(BEATS[next].shape),
    mix,
    heat: BEATS[index].heat * (1 - mix) + BEATS[next].heat * mix,
  };
}
