"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { story, storyPosition } from "@/lib/landing/story";
import { cn } from "@/lib/utils";

const Scene = dynamic(() => import("./scene"), { ssr: false });

let capable: boolean | undefined;

/**
 * True when the 3D scene should run: WebGL works, the person has not asked for less motion,
 * and the device is not obviously low-end. Worked out once per page load.
 */
function canRun3d(): boolean {
  if (capable !== undefined) return capable;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lowEnd =
    (nav.deviceMemory !== undefined && nav.deviceMemory < 4) ||
    (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 2) ||
    nav.connection?.saveData === true;
  let webgl = false;
  try {
    const canvas = document.createElement("canvas");
    webgl = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    webgl = false;
  }
  capable = webgl && !reducedMotion && !lowEnd;
  return capable;
}

const noSubscribe = () => () => {};

/**
 * The layer behind the landing page: a still poster first (also the only thing shown on
 * devices that should not run 3D), then the particle scene fading in over it. It also
 * reports scroll and pointer positions to the scene.
 */
export function StoryStage({ poster }: { poster: React.ReactNode }) {
  const use3d = useSyncExternalStore(noSubscribe, canRun3d, () => false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!use3d) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-beat]")).map(
        (element) => {
          const box = element.getBoundingClientRect();
          return { top: box.top, height: box.height };
        },
      );
      const position = storyPosition(sections, window.innerHeight);
      story.value = position.value;
      story.fade = position.fade;
      // Stop drawing once the story has scrolled away, to save battery.
      setActive(position.fade > 0);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const pointer = (event: PointerEvent) => {
      story.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      story.pointerY = (event.clientY / window.innerHeight) * 2 - 1;
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pointermove", pointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointermove", pointer);
    };
  }, [use3d]);

  return (
    <div className="pointer-events-none fixed inset-0" aria-hidden>
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-1000",
          use3d && ready ? "opacity-0" : "opacity-100",
        )}
      >
        {poster}
      </div>
      {use3d && (
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-1000",
            ready ? "opacity-100" : "opacity-0",
          )}
        >
          <Scene active={active} onReady={() => setReady(true)} />
        </div>
      )}
    </div>
  );
}
