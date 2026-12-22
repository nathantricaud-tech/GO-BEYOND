"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { MonthlyRecap, MonthlyResult } from "@/lib/connected/monthly";
import { useHub } from "./Hub";

const MonthlyDialog = dynamic(() => import("./Memories").then((m) => m.MonthlyDialog));

export default function MonthlyWrapped({ blocked }: { blocked: boolean }) {
  const { read } = useHub();
  const [recap, show] = useState<MonthlyRecap | null>(null);
  const checked = useRef("");
  useEffect(() => {
    if (blocked || recap) return;
    let active = true,
      loading = false,
      timer = 0,
      failures = 0;
    const queue = (ms: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(check, ms);
    };
    async function check() {
      if (!active || loading || document.hidden || !navigator.onLine) return;
      const date = new Date();
      const key = date.getFullYear() + "-" + date.getMonth();
      if (checked.current === key) return;
      // Leave onboarding, rank rewards and exercise forms in front.
      if (document.querySelector("dialog[open], .bit-arcade")) return queue(800);
      loading = true;
      try {
        const data = await read<MonthlyResult>("monthly", {
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });
        if (!active) return;
        if (data && "retry" in data) return queue(61000);
        if (data && (document.hidden || document.querySelector("dialog[open], .bit-arcade")))
          return queue(61000);
        checked.current = key;
        if (data) show(data);
      } catch {
        if (active && ++failures <= 3) queue(3000 * failures);
      } finally {
        loading = false;
      }
    }
    function resume() {
      if (!document.hidden) queue(0);
    }
    function message(e: MessageEvent) {
      if (e.data?.type === "gb-wrapped") {
        checked.current = "";
        resume();
      }
    }
    resume();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("online", resume);
    navigator.serviceWorker?.addEventListener("message", message);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("online", resume);
      navigator.serviceWorker?.removeEventListener("message", message);
    };
  }, [read, blocked, recap]);
  return recap ? <MonthlyDialog data={recap} close={() => show(null)} /> : null;
}
