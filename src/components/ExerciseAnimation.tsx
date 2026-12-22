"use client";
import { useEffect, useRef } from "react";
import { drawExercise } from "@/lib/exercise-pixel";

// The entire catalog shares one visibility observer and clock. No work for hidden tiles.
type Tile = { ctx: CanvasRenderingContext2D; id: string; guide: boolean; frame: number };
const tiles = new Map<HTMLCanvasElement, Tile>();
const visible = new Set<HTMLCanvasElement>();
let watcher: IntersectionObserver | undefined,
  reduced: MediaQueryList | undefined,
  attrs: MutationObserver | undefined;
let timer = 0;
function refresh() {
  clearTimeout(timer);
  if (document.hidden) return;
  const still = reduced?.matches || !!document.documentElement.dataset.quiet;
  const dialogOpen = document.querySelector("dialog.gb-exercise[open]") !== null;
  let playing = false;
  for (const canvas of visible) {
    const tile = tiles.get(canvas);
    if (!tile || (dialogOpen && !tile.guide)) continue;
    if (still) tile.frame = 0;
    drawExercise(tile.ctx, tile.id, tile.frame / 12);
    if (!still && canvas.dataset.paused !== "true") {
      tile.frame++;
      playing = true;
    }
  }
  if (playing) timer = window.setTimeout(refresh, 1000 / 12);
}
function observe(canvas: HTMLCanvasElement, id: string, guide: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (!watcher) {
    reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.addEventListener("change", refresh);
    attrs = new MutationObserver(refresh);
    attrs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-quiet"] });
    document.addEventListener("visibilitychange", refresh);
    watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLCanvasElement;
        if (entry.isIntersecting && tiles.has(el)) visible.add(el);
        else visible.delete(el);
      }
      refresh();
    });
  }
  tiles.set(canvas, { ctx, id, guide, frame: 0 });
  watcher.observe(canvas);
  return () => {
    watcher?.unobserve(canvas);
    tiles.delete(canvas);
    visible.delete(canvas);
    if (!tiles.size) {
      clearTimeout(timer);
      watcher?.disconnect();
      watcher = undefined;
      attrs?.disconnect();
      reduced?.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
    } else if (guide) queueMicrotask(refresh);
  };
}
export default function ExerciseAnimation({
  id,
  size = 64,
  paused = false,
  guide = false,
}: {
  id: string;
  size?: number;
  paused?: boolean;
  guide?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => observe(ref.current!, id, guide), [id, guide]);
  useEffect(() => {
    if (guide) refresh();
  }, [guide, paused]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      className="gb-athlete"
      width="64"
      height="64"
      data-exercise={id}
      data-paused={paused}
      style={{ width: size, height: size }}
    />
  );
}
