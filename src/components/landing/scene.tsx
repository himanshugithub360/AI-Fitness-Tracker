"use client";

import { useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EXAMPLE_MUSCLE_LOAD, PARTS, SHAPES, seededRandom } from "@/lib/landing/shapes";
import { beatMix, SHAPE_ORDER, story } from "@/lib/landing/story";

const VERTEX = /* glsl */ `
uniform float uFrom;
uniform float uTo;
uniform float uMix;
uniform float uTime;
uniform float uSize;
uniform float uHeat;
uniform float uPixelRatio;
uniform float uLoad[6];
attribute vec3 aPlate;
attribute vec3 aBars;
attribute vec3 aChat;
attribute vec3 aSkeleton;
attribute float aPart;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;

vec3 shapeAt(float i) {
  if (i < 0.5) return position;
  if (i < 1.5) return aPlate;
  if (i < 2.5) return aBars;
  if (i < 3.5) return aChat;
  return aSkeleton;
}

void main() {
  float m = uMix;
  vec3 p = mix(shapeAt(uFrom), shapeAt(uTo), m);

  // Points lift off and drift while they travel, then settle into the new shape.
  vec3 drift = normalize(vec3(sin(aSeed * 91.7), cos(aSeed * 47.3), sin(aSeed * 13.1 + 1.0)));
  p += drift * sin(m * 3.14159) * (0.25 + aSeed * 0.55);
  p += 0.012 * vec3(sin(uTime * 1.3 + aSeed * 40.0), cos(uTime * 1.1 + aSeed * 30.0), 0.0);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.55 + aSeed * 0.9) * uPixelRatio / -mv.z;

  vec3 ice = vec3(0.51, 0.84, 1.0);
  vec3 ember = vec3(1.0, 0.42, 0.24);
  vec3 gold = vec3(1.0, 0.78, 0.34);
  vec3 base = mix(ice, vec3(0.9, 0.94, 1.0), smoothstep(0.35, 0.95, aSeed));
  base = mix(base, ember, step(0.96, aSeed));

  int part = int(aPart + 0.5);
  float load = uLoad[part];
  vec3 hot = mix(gold, ember, smoothstep(0.55, 0.95, load));
  vec3 heat = part == 0 ? vec3(0.32, 0.37, 0.48) : mix(ice * 0.55, hot, smoothstep(0.1, 0.6, load));

  vColor = mix(base, heat, uHeat);
  vAlpha = (0.65 + 0.6 * aSeed) * smoothstep(-14.0, -5.0, mv.z);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, a * a * vAlpha * uOpacity);
}
`;

function buildGeometry(count: number) {
  const geometry = new THREE.BufferGeometry();
  const [body, plate, bars, chat, skeleton] = SHAPE_ORDER.map((name) => SHAPES[name](count));
  geometry.setAttribute("position", new THREE.BufferAttribute(body.positions, 3));
  geometry.setAttribute("aPlate", new THREE.BufferAttribute(plate.positions, 3));
  geometry.setAttribute("aBars", new THREE.BufferAttribute(bars.positions, 3));
  geometry.setAttribute("aChat", new THREE.BufferAttribute(chat.positions, 3));
  geometry.setAttribute("aSkeleton", new THREE.BufferAttribute(skeleton.positions, 3));
  geometry.setAttribute("aPart", new THREE.BufferAttribute(body.parts, 1));
  const rand = seededRandom(99);
  geometry.setAttribute(
    "aSeed",
    new THREE.BufferAttribute(Float32Array.from({ length: count }, rand), 1),
  );
  // The shapes change on the GPU, so the bounding sphere from the body is not reliable.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
  return geometry;
}

function buildMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uFrom: { value: 0 },
      uTo: { value: 0 },
      uMix: { value: 0 },
      uTime: { value: 0 },
      uSize: { value: 24 },
      uHeat: { value: 0 },
      uOpacity: { value: 1 },
      uPixelRatio: { value: 1 },
      uLoad: { value: PARTS.map((part) => EXAMPLE_MUSCLE_LOAD[part]) },
    },
  });
}

function Particles({ count, onReady }: { count: number; onReady: () => void }) {
  const [geometry] = useState(() => buildGeometry(count));
  const [initialMaterial] = useState(buildMaterial);
  // Uniforms change every frame, so the material is reached through a ref.
  const points = useRef<THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>>(null);
  const group = useRef<THREE.Group>(null);
  const shown = useRef({ value: story.value, pointerX: 0, pointerY: 0, ready: false });
  const width = useThree((state) => state.size.width);
  const pixelRatio = useThree((state) => state.viewport.dpr);

  useFrame((state, delta) => {
    const s = shown.current;
    // Ease toward the scroll position so a fast flick still reads as a smooth morph.
    const ease = 1 - Math.exp(-delta * 5);
    s.value += (story.value - s.value) * ease;
    s.pointerX += (story.pointerX - s.pointerX) * ease;
    s.pointerY += (story.pointerY - s.pointerY) * ease;

    const { from, to, mix, heat } = beatMix(s.value);
    if (!points.current) return;
    const u = points.current.material.uniforms;
    u.uFrom.value = from;
    u.uTo.value = to;
    u.uMix.value = mix;
    u.uHeat.value = heat;
    u.uTime.value = state.clock.elapsedTime;
    u.uPixelRatio.value = pixelRatio;

    const wide = width >= 1024;
    u.uOpacity.value = story.fade * (wide ? 1 : 0.42);
    u.uSize.value = wide ? 30 : 26;

    if (group.current) {
      group.current.position.x = wide ? 1.75 : 0;
      group.current.scale.setScalar(wide ? 1 : 0.86);
      group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.22) * 0.45 + s.pointerX * 0.3;
      group.current.rotation.x = s.pointerY * 0.08;
    }

    if (!s.ready) {
      s.ready = true;
      onReady();
    }
  });

  return (
    <group ref={group}>
      <points ref={points} geometry={geometry} material={initialMaterial} />
    </group>
  );
}

/** The 3D particle story. Loaded only in the browser, and only on capable devices. */
export default function Scene({ active, onReady }: { active: boolean; onReady: () => void }) {
  // Fewer points on small screens, which are usually phones with smaller GPUs.
  const [count] = useState(() => (window.innerWidth < 768 ? 3500 : 7000));

  return (
    <Canvas
      camera={{ position: [0, 0, 8], fov: 35 }}
      dpr={[1, 1.75]}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      frameloop={active ? "always" : "never"}
      aria-hidden
    >
      <Particles count={count} onReady={onReady} />
    </Canvas>
  );
}
