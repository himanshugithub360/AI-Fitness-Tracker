/**
 * Point clouds for the landing page's 3D story. Every shape has the same number of points,
 * so the scene can morph any shape into any other by moving point i to point i.
 *
 * Everything is generated from code with a seeded random generator: no 3D model files, and
 * the server-rendered poster and the browser's 3D scene draw the very same body.
 */

export type Vec3 = [number, number, number];

/** Muscle groups, used to colour the body by training load in the "body scan" beat. */
export const PARTS = ["other", "chest", "arms", "shoulders", "core", "legs"] as const;
export type Part = (typeof PARTS)[number];

export type Shape = {
  /** x, y, z for each point. */
  positions: Float32Array;
  /** Index into PARTS for each point (all "other" for shapes that are not a body). */
  parts: Float32Array;
};

/** mulberry32: small, fast and good enough for scattering points. */
export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;

function unitVector(rand: Rand): Vec3 {
  const z = rand() * 2 - 1;
  const angle = rand() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(angle), r * Math.sin(angle), z];
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec3): Vec3 => scale(a, 1 / (length(a) || 1));

/** A point on the surface of a tapered tube from a to b. */
function onTube(rand: Rand, a: Vec3, b: Vec3, r0: number, r1: number): Vec3 {
  const axis = sub(b, a);
  const dir = normalize(axis);
  const helper: Vec3 = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(dir, helper));
  const v = cross(dir, u);
  const t = rand();
  const angle = rand() * Math.PI * 2;
  const r = r0 + (r1 - r0) * t;
  return [
    a[0] + axis[0] * t + r * (Math.cos(angle) * u[0] + Math.sin(angle) * v[0]),
    a[1] + axis[1] * t + r * (Math.cos(angle) * u[1] + Math.sin(angle) * v[1]),
    a[2] + axis[2] * t + r * (Math.cos(angle) * u[2] + Math.sin(angle) * v[2]),
  ];
}

/** A point on the surface of an ellipsoid. */
function onEllipsoid(rand: Rand, c: Vec3, r: Vec3): Vec3 {
  const n = unitVector(rand);
  return [c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]];
}

type Piece = { weight: number; part: Part; sample: (rand: Rand) => Vec3 };

/** Fills a shape by picking pieces in proportion to their weight. */
function fill(count: number, seed: number, pieces: Piece[]): Shape {
  const rand = seededRandom(seed);
  const total = pieces.reduce((sum, piece) => sum + piece.weight, 0);
  const positions = new Float32Array(count * 3);
  const parts = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let pick = rand() * total;
    let piece = pieces[pieces.length - 1];
    for (const candidate of pieces) {
      pick -= candidate.weight;
      if (pick <= 0) {
        piece = candidate;
        break;
      }
    }
    const p = piece.sample(rand);
    positions.set(p, i * 3);
    parts[i] = PARTS.indexOf(piece.part);
  }
  return { positions, parts };
}

const mirror = (p: Vec3): Vec3 => [-p[0], p[1], p[2]];

/** Both sides of the body from the left side's pieces. */
function bothSides(pieces: Piece[]): Piece[] {
  return pieces.flatMap((piece) => [
    piece,
    { ...piece, sample: (rand: Rand) => mirror(piece.sample(rand)) },
  ]);
}

/** A standing athlete, about 3.4 units tall, centred on the origin. */
export function bodyShape(count: number, seed = 7): Shape {
  const tube = (a: Vec3, b: Vec3, r0: number, r1: number) => (rand: Rand) =>
    onTube(rand, a, b, r0, r1);
  const blob = (c: Vec3, r: Vec3) => (rand: Rand) => onEllipsoid(rand, c, r);

  const left: Piece[] = [
    { weight: 5, part: "shoulders", sample: blob([-0.4, 1.06, 0], [0.14, 0.12, 0.13]) },
    { weight: 7, part: "arms", sample: tube([-0.44, 1.02, 0], [-0.52, 0.5, 0.03], 0.09, 0.072) },
    { weight: 5, part: "arms", sample: tube([-0.52, 0.5, 0.03], [-0.57, 0.0, 0.1], 0.068, 0.045) },
    { weight: 1.5, part: "other", sample: blob([-0.58, -0.13, 0.11], [0.045, 0.09, 0.035]) },
    { weight: 2.5, part: "chest", sample: blob([-0.15, 0.86, 0.11], [0.17, 0.13, 0.08]) },
    { weight: 11, part: "legs", sample: tube([-0.16, 0.02, 0], [-0.19, -0.8, 0.03], 0.14, 0.085) },
    { weight: 8, part: "legs", sample: tube([-0.19, -0.8, 0.03], [-0.2, -1.56, 0], 0.085, 0.05) },
    { weight: 2, part: "other", sample: blob([-0.2, -1.66, 0.07], [0.06, 0.04, 0.13]) },
  ];

  return fill(count, seed, [
    ...bothSides(left),
    { weight: 6, part: "other", sample: blob([0, 1.46, 0.01], [0.16, 0.2, 0.18]) },
    { weight: 1.5, part: "other", sample: tube([0, 1.18, 0], [0, 1.3, 0.01], 0.07, 0.065) },
    { weight: 13, part: "chest", sample: blob([0, 0.84, 0], [0.37, 0.32, 0.2]) },
    { weight: 10, part: "core", sample: blob([0, 0.42, 0], [0.28, 0.3, 0.17]) },
    { weight: 6, part: "core", sample: blob([0, 0.08, 0], [0.3, 0.18, 0.18]) },
  ]);
}

/** Tilts a point toward the camera around the x axis. */
function tilt(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}

/** A plate seen from above at an angle: rim, rice, a bowl of dal and a roti. */
export function plateShape(count: number, seed = 11): Shape {
  const angle = 1.05;
  const onPlate = (sample: (rand: Rand) => Vec3) => (rand: Rand) => tilt(sample(rand), angle);
  const ring = (radius0: number, radius1: number, y: number) => (rand: Rand) => {
    const a = rand() * Math.PI * 2;
    const r = radius0 + (radius1 - radius0) * rand();
    return [r * Math.cos(a), y, r * Math.sin(a)] as Vec3;
  };
  const dome = (cx: number, cz: number, radius: number, height: number) => (rand: Rand) => {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * radius;
    const y = height * Math.sqrt(Math.max(0, 1 - (r / radius) ** 2));
    return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)] as Vec3;
  };

  // The bowl's rim sits around the dal.
  const bowlRim = (rand: Rand): Vec3 => {
    const p = ring(0.3, 0.38, 0.14)(rand);
    return [p[0] + 0.45, p[1], p[2] - 0.3];
  };

  return recentre(
    fill(count, seed, [
      { weight: 20, part: "other", sample: onPlate(ring(1.12, 1.32, 0)) },
      { weight: 10, part: "other", sample: onPlate(ring(0, 1.1, -0.02)) },
      { weight: 22, part: "other", sample: onPlate(dome(-0.42, -0.25, 0.5, 0.32)) },
      { weight: 12, part: "other", sample: onPlate(bowlRim) },
      { weight: 9, part: "other", sample: onPlate(dome(0.45, -0.3, 0.32, 0.12)) },
      { weight: 16, part: "other", sample: onPlate(dome(0.1, 0.5, 0.42, 0.06)) },
    ]),
    1.15,
  );
}

/** Scales a shape about the origin. */
function recentre(shape: Shape, factor: number): Shape {
  for (let i = 0; i < shape.positions.length; i++) shape.positions[i] *= factor;
  return shape;
}

/** A symmetric voice waveform made of vertical bars, which also reads as a barcode. */
export function barsShape(count: number, seed = 13): Shape {
  const bars = 28;
  const width = 2.9;
  const heights = Array.from({ length: bars }, (_, i) => {
    const x = i / (bars - 1);
    const envelope = Math.sin(Math.PI * x) ** 0.8;
    const ripple = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
    return 0.12 + 1.25 * envelope * ripple;
  });
  return fill(count, seed, [
    {
      weight: 1,
      part: "other",
      sample: (rand) => {
        const i = Math.floor(rand() * bars);
        const x = -width / 2 + (i / (bars - 1)) * width + (rand() - 0.5) * 0.045;
        const y = (rand() * 2 - 1) * heights[i];
        return [x, y, (rand() - 0.5) * 0.08];
      },
    },
  ]);
}

/** A point inside (or on the edge of) a rounded rectangle in the x/y plane. */
function roundedRect(
  rand: Rand,
  cx: number,
  cy: number,
  w: number,
  h: number,
  radius: number,
  edge: boolean,
): Vec3 {
  for (;;) {
    let x: number;
    let y: number;
    if (edge) {
      // Walk the outline: pick a spot on the rectangle's perimeter, then pull corners in.
      const t = rand() * 2 * (w + h);
      if (t < w) [x, y] = [t - w / 2, -h / 2];
      else if (t < w + h) [x, y] = [w / 2, t - w - h / 2];
      else if (t < 2 * w + h) [x, y] = [t - w - h - w / 2, h / 2];
      else [x, y] = [-w / 2, t - 2 * w - h - h / 2];
    } else {
      [x, y] = [(rand() - 0.5) * w, (rand() - 0.5) * h];
    }
    const dx = Math.max(0, Math.abs(x) - (w / 2 - radius));
    const dy = Math.max(0, Math.abs(y) - (h / 2 - radius));
    const outside = Math.hypot(dx, dy) - radius;
    if (outside > 0.001) {
      if (!edge) continue;
      const k = radius / Math.hypot(dx, dy);
      x = Math.sign(x) * (w / 2 - radius + dx * k);
      y = Math.sign(y) * (h / 2 - radius + dy * k);
    }
    return [cx + x, cy + y, (rand() - 0.5) * 0.06];
  }
}

/** Two chat bubbles: a short message from you and a longer answer from the coach. */
export function chatShape(count: number, seed = 17): Shape {
  const line = (cx: number, cy: number, w: number) => (rand: Rand) =>
    [cx - w / 2 + rand() * w, cy + (rand() - 0.5) * 0.05, 0] as Vec3;
  return fill(count, seed, [
    { weight: 14, part: "other", sample: (r) => roundedRect(r, 0.5, 0.78, 1.5, 0.52, 0.22, true) },
    { weight: 5, part: "other", sample: (r) => roundedRect(r, 0.5, 0.78, 1.5, 0.52, 0.22, false) },
    { weight: 5, part: "other", sample: line(0.42, 0.78, 1.0) },
    { weight: 20, part: "other", sample: (r) => roundedRect(r, -0.3, -0.35, 2.1, 1.1, 0.3, true) },
    { weight: 6, part: "other", sample: (r) => roundedRect(r, -0.3, -0.35, 2.1, 1.1, 0.3, false) },
    { weight: 6, part: "other", sample: line(-0.4, -0.08, 1.6) },
    { weight: 6, part: "other", sample: line(-0.5, -0.35, 1.4) },
    { weight: 4, part: "other", sample: line(-0.75, -0.62, 0.9) },
  ]);
}

/** A tracked skeleton at the bottom of a squat: joints and bones, like a pose tracker. */
export function skeletonShape(count: number, seed = 19): Shape {
  const joints: Record<string, Vec3> = {
    head: [0, 0.98, 0.2],
    neck: [0, 0.68, 0.12],
    pelvis: [0, -0.32, -0.25],
    lShoulder: [-0.34, 0.6, 0.08],
    lElbow: [-0.4, 0.42, 0.5],
    lWrist: [-0.3, 0.5, 0.92],
    lHip: [-0.18, -0.34, -0.22],
    lKnee: [-0.34, -0.5, 0.5],
    lAnkle: [-0.24, -1.42, 0.08],
    lToe: [-0.28, -1.52, 0.32],
  };
  for (const [name, p] of Object.entries(joints)) {
    if (name.startsWith("l")) joints[`r${name.slice(1)}`] = mirror(p);
  }
  const bones: [string, string][] = [
    ["neck", "pelvis"],
    ["lShoulder", "rShoulder"],
    ["lHip", "rHip"],
  ];
  for (const side of ["l", "r"]) {
    bones.push(
      [`${side}Shoulder`, `${side}Elbow`],
      [`${side}Elbow`, `${side}Wrist`],
      [`${side}Hip`, `${side}Knee`],
      [`${side}Knee`, `${side}Ankle`],
      [`${side}Ankle`, `${side}Toe`],
    );
  }
  const pieces: Piece[] = bones.map(([a, b]) => ({
    weight: length(sub(joints[a], joints[b])),
    part: "other",
    sample: (rand) => onTube(rand, joints[a], joints[b], 0.018, 0.018),
  }));
  for (const [name, p] of Object.entries(joints)) {
    if (name === "head") continue;
    pieces.push({
      weight: 0.09,
      part: "other",
      sample: (rand) => onEllipsoid(rand, p, [0.05, 0.05, 0.05]),
    });
  }
  pieces.push({
    weight: 0.9,
    part: "other",
    sample: (rand) => onEllipsoid(rand, joints.head, [0.15, 0.18, 0.16]),
  });
  return recentre(fill(count, seed, pieces), 1.35);
}

/** The order the story uses them in. */
export const SHAPES = {
  body: bodyShape,
  plate: plateShape,
  bars: barsShape,
  chat: chatShape,
  skeleton: skeletonShape,
} as const;

export type ShapeName = keyof typeof SHAPES;

/** Example weekly training load per muscle group, 0 to 1, for the body-scan beat. */
export const EXAMPLE_MUSCLE_LOAD: Record<Part, number> = {
  other: 0,
  chest: 0.9,
  arms: 0.7,
  shoulders: 0.65,
  core: 0.35,
  legs: 0.15,
};

/**
 * Flattens the body to 2D dots for the poster that shows before (or instead of) the 3D
 * scene. Returns x, y in a 0..1 box and a depth for shading.
 */
export function posterDots(count: number): { x: number; y: number; depth: number }[] {
  const { positions } = bodyShape(count);
  const dots: { x: number; y: number; depth: number }[] = [];
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    dots.push({ x: 0.5 + x / 2.2, y: 0.5 - y / 3.6, depth: (z + 0.3) / 0.6 });
  }
  return dots;
}
