"use client";
import { useEffect, useRef } from "react";
import type { Look } from "@/lib/connected/model";
import type { Pose } from "@/lib/connected/pixel";
import { scene, type Scene } from "@/lib/connected/scene";

export default function Sprite({
  look,
  pose = "idle",
  size = 86,
  mode = "sprite",
  still = false,
  install = false,
}: {
  look: Look;
  pose?: Pose;
  size?: number;
  mode?: Scene;
  still?: boolean;
  install?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const small = mode === "sprite";
  const gym = mode === "gym",
    scale = small && size < 80 ? 1 : 2;
  useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let count = 0,
      timer = 0,
      visible = false;
    const start = performance.now();
    function tick() {
      if (!ctx) return;
      const reduced = still || motion.matches || !!document.documentElement.dataset.quiet;
      scene(
        ctx,
        look,
        reduced ? 0 : count++,
        pose,
        mode,
        install && !reduced && performance.now() - start < 1400,
      );
      if (!reduced && visible && !document.hidden) timer = window.setTimeout(tick, gym ? 66 : 95);
    }
    function refresh() {
      clearTimeout(timer);
      tick();
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    io.observe(el);
    refresh();
    const mo = new MutationObserver(refresh);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-quiet"] });
    document.addEventListener("visibilitychange", refresh);
    motion.addEventListener("change", refresh);
    return () => {
      clearTimeout(timer);
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      motion.removeEventListener("change", refresh);
    };
  }, [look, pose, mode, still, install, scale, gym]);
  return (
    <canvas
      aria-label={look.robot}
      role="img"
      data-pose={pose}
      className="gb-pixels"
      ref={ref}
      width={(small ? 72 : gym ? 160 : 240) * scale}
      height={(small ? 72 : gym ? 90 : 120) * scale}
      style={{ width: small ? size : "100%" }}
    />
  );
}
