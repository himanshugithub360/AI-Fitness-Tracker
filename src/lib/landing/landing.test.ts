import { describe, expect, it } from "vitest";
import { PARTS, posterDots, seededRandom, SHAPES } from "./shapes";
import { BEATS, beatMix, SHAPE_ORDER, storyPosition } from "./story";

describe("particle shapes", () => {
  it.each(Object.keys(SHAPES) as (keyof typeof SHAPES)[])(
    "%s has every point, all finite and on screen",
    (name) => {
      const shape = SHAPES[name](2000);
      expect(shape.positions).toHaveLength(6000);
      expect(shape.parts).toHaveLength(2000);
      for (const value of shape.positions) {
        expect(Number.isFinite(value)).toBe(true);
        expect(Math.abs(value)).toBeLessThan(2.2);
      }
    },
  );

  it("is the same on the server and in the browser", () => {
    expect(SHAPES.body(500).positions).toEqual(SHAPES.body(500).positions);
    const a = seededRandom(5);
    const b = seededRandom(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("tags the body's points with every muscle group", () => {
    const { parts } = SHAPES.body(4000);
    const seen = new Set(Array.from(parts));
    expect(seen.size).toBe(PARTS.length);
  });

  it("draws a standing figure taller than it is wide", () => {
    const { positions } = SHAPES.body(3000);
    const xs = positions.filter((_, i) => i % 3 === 0);
    const ys = positions.filter((_, i) => i % 3 === 1);
    const span = (values: Float32Array) => Math.max(...values) - Math.min(...values);
    expect(span(ys)).toBeGreaterThan(3);
    expect(span(xs)).toBeLessThan(1.6);
  });

  it("fits the poster's dots inside its frame", () => {
    for (const dot of posterDots(800)) {
      expect(dot.x).toBeGreaterThanOrEqual(0);
      expect(dot.x).toBeLessThanOrEqual(1);
      expect(dot.y).toBeGreaterThanOrEqual(0);
      expect(dot.y).toBeLessThanOrEqual(1);
    }
  });
});

describe("scroll story", () => {
  const sections = [
    { top: 0, height: 1000 },
    { top: 1000, height: 1000 },
    { top: 2000, height: 1000 },
  ];
  const at = (scroll: number) =>
    storyPosition(
      sections.map((s) => ({ top: s.top - scroll, height: s.height })),
      800,
    );

  it("follows the middle of the screen through the sections", () => {
    expect(at(0)).toEqual({ value: 0.4, fade: 1 });
    expect(at(1100)).toEqual({ value: 1.5, fade: 1 });
  });

  it("fades the scene out after the last section", () => {
    expect(at(2600).fade).toBe(1);
    // The fade takes 60% of the screen height (480 px) after the last section ends.
    expect(at(2840).fade).toBeCloseTo(0.5);
    expect(at(4000).fade).toBe(0);
  });

  it("holds each shape, then morphs into the next near the end of its section", () => {
    expect(beatMix(1.3)).toMatchObject({ from: 1, to: 2, mix: 0 });
    expect(beatMix(1.99).mix).toBeCloseTo(1, 1);
    expect(beatMix(BEATS.length + 3)).toMatchObject({ mix: 0 });
  });

  it("only lights up muscles in the body-scan beat", () => {
    const scan = BEATS.findIndex((beat) => beat.heat === 1);
    expect(BEATS[scan].shape).toBe("body");
    expect(beatMix(scan + 0.2).heat).toBe(1);
    expect(beatMix(0.2).heat).toBe(0);
    expect(SHAPE_ORDER).toContain(BEATS[scan].shape);
  });
});
