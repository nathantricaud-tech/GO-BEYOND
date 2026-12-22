"use client";
import { ui } from "@/lib/ui-copy";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useHub, useCopy } from "./connected/Hub";
import Sprite from "./connected/Sprite";
import { paint } from "@/lib/connected/pixel";
import { items, catalog, type Look } from "@/lib/connected/model";
import { objects } from "@/lib/connected/copy";
import { RANKS, translateRankName } from "@/lib/ranks";
import { useLang } from "@/lib/i18n";

export const lengths = [0, 1.8, 2.2, 2.7, 3.3, 4, 4.8, 5.6, 6.5, 8, 12];

export function Celebration({ level, close, robot }: { level: number; close: () => void; robot?: Look }) {
  const { lang } = useLang();
  const canvas = useRef<HTMLCanvasElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const onClose = useRef(close);
  const look = useRef(robot);
  useEffect(() => {
    onClose.current = close;
  }, [close]);
  const rank = RANKS[level];
  const title = translateRankName(rank, lang);
  useEffect(() => {
    const modal = dialog.current!,
      ctx = canvas.current!.getContext("2d")!;
    modal.showModal();
    const reduced =
      !!document.documentElement.dataset.quiet || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? 2 : lengths[level];
    const start = performance.now();
    let frame = 0,
      last = -1;
    const box = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const gold = "#ffcb4b",
      mint = "#72ffce",
      night = "#170d32",
      pink = "#ff658f",
      ice = "#fff6cb";
    function draw(now: number) {
      const seconds = (now - start) / 1000;
      if (seconds >= duration) {
        onClose.current();
        return;
      }
      frame = requestAnimationFrame(draw);
      const tick = Math.floor(seconds * 24);
      if (tick === last || (reduced && last >= 0)) return;
      last = tick;
      const t = reduced ? 0.88 : Math.max(0, seconds / duration);
      const final = level === 10,
        room = level >= 7 && t > 0.22;
      const reveal = t > (final ? 0.68 : 0.47);
      const pulse = Math.sin(t * duration * 5);
      box(0, 0, 180, 180, night);
      for (let i = 0; i < 9; i++)
        box(
          0,
          55 + i * 8,
          180,
          8,
          ["#211442", "#27174a", "#36195c", "#431c6c", "#61267b", "#932d88", "#c44086", "#ff8579", "#ffc067"][
            i
          ],
        );
      for (let i = 0; i < 30 + level * 3; i++)
        box((i * 73) % 180, (i * 31) % 82, 1, 1, (tick + i) % 17 < 5 ? gold : "#8568ad");
      if (room) {
        for (let i = 0; i < 6; i++) {
          const side = i % 2,
            depth = Math.floor(i / 2);
          const w = 30 - depth * 6,
            h = w * 2;
          const x = side ? 180 - w - depth * 21 : depth * 21;
          const y = 126 - h - depth * 7;
          const neon = [mint, pink, gold][(i + level) % 3];
          box(x, y, w, h, neon);
          box(x + 2, y + 2, w - 4, h - 4, night);
          box(x + 3, y + 4, w - 6, 4, neon);
          box(x + 4, y + 11, w - 8, w * 0.65, "#483395");
          box(x + 5, y + 12 + ((tick + i) % 5), 4, 4, ice);
          box(x, y + h * 0.68, w, 3, neon);
          box(x + 3, y + h * 0.68 - 4, 2, 4, pink);
        }
      }
      for (let i = -6; i <= 6; i++)
        for (let y = 0; y < 52; y++) box(90 + i * (7 + y * 0.48), 128 + y, 1, 1, "#61348a");
      for (let i = 0; i < 5; i++) box(0, 129 + ((i * 10 + tick / 2) % 51), 180, 1, "#693f95");
      const arrive = Math.min(1, t * 6);
      const y = 109 - 80 * (1 - arrive) + Math.abs(pulse) * 2;
      if (!final || t < 0.53) {
        box(66, y, 48, 23, "#8d422d");
        box(69, y + 2, 42, 18, "#cf622c");
        box(69, y + 2, 4, 18, gold);
        box(107, y + 2, 4, 18, gold);
        const lid = y - 9 - Math.min(11, Math.max(0, (t - 0.2) * 110));
        box(65, lid, 50, 10, gold);
        box(69, lid + 2, 42, 6, "#b84b29");
        if (t > 0.2) box(68, lid + 10, 44, y - lid - 9, ice);
        box(85, y, 10, 9, gold);
        box(89, y + 2, 2, 4, night);
      }
      if (t > 0.22) {
        for (let i = 0; i < level * 4; i++) {
          const a = (t - 0.22) * duration;
          const p = a * 1.1 - i * 0.11;
          if (p < 0) continue;
          const f = p % 1;
          const x = 90 + (i % 2 ? 1 : -1) * (12 + ((i * 23) % 84)) * f;
          const yy = 101 - 4 * f * (1 - f) * (28 + ((i * 19) % 72)) + 30 * f;
          const w = 2 + Math.abs(Math.cos(i + f * 10)) * 4;
          box(x, yy, w, 7, "#ff862e");
          box(x, yy, w, 5, gold);
          box(x, yy + 1, 1, 3, ice);
        }
      }
      if (final && t > 0.43) {
        if (!look.current) {
          const by = 79 - Math.min(36, (t - 0.43) * 160) + pulse * 2;
          box(73, by, 34, 22, mint);
          box(77, by + 4, 26, 13, night);
          box(81, by + 8, 4, 6, gold);
          box(95, by + 8, 4, 6, gold);
          box(89, by - 6, 2, 6, mint);
          box(87, by - 8, 6, 3, pink);
          box(77, by + 23, 6, 5, pink);
          box(97, by + 23, 6, 5, pink);
        }
        if (t > 0.61) {
          for (let j = 0; j < 4; j++) {
            const f = ((t - 0.61) * 5 + j / 4) % 1;
            for (let k = 0; k < 16; k++)
              box(
                25 + j * 43 + Math.cos(k * 0.393) * 27 * f,
                33 + (j % 2) * 37 + Math.sin(k * 0.393) * 27 * f,
                2,
                2,
                [pink, mint, gold, ice][j],
              );
          }
        }
      }
      if (look.current && t > 0.22) {
        ctx.save();
        ctx.translate(final ? 90 : 145, final ? 44 : 119);
        ctx.scale(final ? 0.98 : 0.72, final ? 0.98 : 0.72);
        paint(ctx, look.current, Math.floor(tick / 2), "joy");
        ctx.restore();
      }
      if (reveal) {
        const yy = final ? 92 : 53;
        box(17, yy - 2, 146, 34, rank.color);
        box(19, yy, 142, 30, night);
        ctx.textAlign = "center";
        ctx.fillStyle = ice;
        ctx.font = "9px 'Beyond Bits',monospace";
        ctx.fillText(ui(lang, "RankCinema.rank_up"), 90, yy + 11);
        ctx.fillStyle = mint;
        ctx.font = "16px 'Beyond Bits',monospace";
        ctx.fillText(title.toUpperCase(), 90, yy + 26);
      }
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      modal.close();
    };
  }, [level, title, lang, rank.color]);
  return createPortal(
    <dialog
      className="gb-movie"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <canvas ref={canvas} width="180" height="180" aria-hidden />
      <button autoFocus onClick={close}>
        {ui(lang, "RankCinema.skip")} ›
      </button>
    </dialog>,
    document.body,
  );
}

function Bonus({ level, close }: { level: number; close: () => void }) {
  const { state } = useHub(),
    { tr, lang } = useCopy();
  const ref = useRef<HTMLDialogElement>(null);
  const item = items.find((i) => catalog[i][1] === level)!;
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog className="gb-lab" ref={ref} onCancel={close}>
      <div className="gb-body gb-stack text-center">
        <h2>{tr("bonus")}</h2>
        <Sprite
          look={{ ...state, gear: { ...state.gear, [catalog[item][0]]: item } }}
          pose="joy"
          mode="lab"
          install
        />
        <strong>{objects[lang][item]}</strong>
        <p>{tr("automatic")}</p>
        <button className="gb-action" onClick={close}>
          {tr("next")}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
export function RankWatcher({ profileId }: { profileId: number }) {
  const { state, ready } = useHub();
  const [queue, setQueue] = useState<number[]>([]);
  const [bonus, show] = useState(false);
  useEffect(() => {
    if (!ready) return;
    try {
      const key = "gb_last_rank_" + profileId,
        previous = localStorage.getItem(key);
      if (previous !== null && Number(previous) >= 0 && Number(previous) < state.rank) {
        const newRanks = RANKS.map((_, i) => i).filter((i) => i > Number(previous) && i <= state.rank);
        queueMicrotask(() => setQueue((q) => q.concat(newRanks)));
      }
      if (previous === null || Number(previous) < state.rank) localStorage.setItem(key, String(state.rank));
    } catch {}
  }, [profileId, ready, state.rank]);
  if (!queue.length) return null;
  return bonus ? (
    <Bonus
      level={queue[0]}
      close={() => {
        show(false);
        setQueue((q) => q.slice(1));
      }}
    />
  ) : (
    <Celebration robot={state} key={queue[0]} level={queue[0]} close={() => show(true)} />
  );
}

export function HomeBadge() {
  const { lang } = useLang(),
    { state, ready } = useHub();
  if (!ready) return null;
  const rank = RANKS[state.rank];
  return (
    <span className="gb-current" style={{ borderColor: rank.color }}>
      {rank.emoji} {translateRankName(rank, lang)}
    </span>
  );
}
