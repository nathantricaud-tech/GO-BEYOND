"use client";
import {useHub} from "./connected/Hub";
import Sprite from "./connected/Sprite";
import {paint} from "@/lib/connected/pixel";
import NextImage from "next/image";
import {ui} from "@/lib/ui-copy";
import {copy} from "@/lib/connected/copy";
import { Pixel } from "./Pixels";

import { useState, useEffect, useCallback, useRef } from "react";
import ExerciseAnimation from "./ExerciseAnimation";
import { useLang } from "@/lib/i18n";
import { localReps, EXERCISE_FR, translateDifficulty } from "@/lib/exercise-i18n";
import { translateRankName } from "@/lib/ranks";

interface RankDef {
  key: string;
  name: string;
  emoji: string;
  color: string;
  threshold: number;
}

interface QuestExercise {
  id: string;
  name: string;
  emoji: string;
  difficulty: string;
  defaultSets: number;
  defaultReps: string;
  category: string;
  muscleGroup: string;
}

interface RankData {
  points: number;
  rankIndex: number;
  rank: RankDef;
  nextRank: RankDef | null;
  pointsIntoRank: number;
  pointsForNextRank: number | null;
  progressPct: number;
  streak: number;
  totalActiveDays: number;
  totalFullDays: number;
  questsCompleted: number;
  allRanks: RankDef[];
  todaysQuest: QuestExercise;
  questDoneToday: boolean;
  questBonusPoints: number;
}

interface Photo {
  id: number;
  rev: string;
  photoData: string;
  monthKey: string;
  note: string | null;
  createdAt: string;
}

function monthLabel(monthKey: string, lang: "fr" | "en" = "fr") {
  const [y, m] = monthKey.split("-");
  const d = new Date(parseInt(y), parseInt(m) - 1, 1);
  const label = d.toLocaleDateString(ui(lang,"RankGallery.en_us"), { month: "long", year: "numeric" });
  return lang === "fr" ? label.charAt(0).toUpperCase() + label.slice(1) : label;
}

/** Animates a number counting up from 0 to `value` over `duration` ms. */
function useCountUp(value: number, duration = 900) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let raf: number;
    const start = performance.now();
    const from = 0;
    const step = (now: number) => {
      const progress = document.documentElement.dataset.quiet || matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return display;
}

export function RankSection({ profileId }: { profileId: number }) {
  const { lang } = useLang();
  const hub=useHub();
  const [data, setData] = useState<RankData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [completingQuest, setCompletingQuest] = useState(false);
  const animatedPoints = useCountUp(data?.points ?? 0, 1100);

  const fetchRank = useCallback(() => {
    return fetch(`/api/rank?profileId=${profileId}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok || !d || !d.rank) throw new Error(d?.error || "invalid rank payload");
        return d;
      })
      .then((d) => {
        setData(d);
        setLoadError(false);
        window.dispatchEvent(new Event("gb-rank-sync"));
        return d as RankData;
      });
  }, [profileId]);

  useEffect(() => {
    fetchRank().catch(() => setLoadError(true)).finally(() => setLoading(false));
  }, [fetchRank]);

  async function completeQuest() {
    if (!data || data.questDoneToday) return;
    setCompletingQuest(true);
    try {
      await hub.send("quest", { exercise: data.todaysQuest.id, lang });
      await fetchRank();
    } catch {
      setLoadError(true);
    } finally {
      setCompletingQuest(false);
    }
  }

  const shareBadge = useCallback(async () => {
    if (!data) return;
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    const bg = ctx.createLinearGradient(0, 0, 800, 800);
    bg.addColorStop(0, "#301f55");
    bg.addColorStop(1, "#10102b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 800, 800);

    // Glow behind badge
    const glow = ctx.createRadialGradient(400, 300, 40, 400, 300, 260);
    glow.addColorStop(0, data.rank.color + "55");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 800, 800);

    // Badge circle
    ctx.beginPath();
    ctx.arc(400, 300, 140, 0, Math.PI * 2);
    ctx.fillStyle = data.rank.color + "22";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = data.rank.color;
    ctx.stroke();

    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.translate(400,295);
    ctx.scale(4,4);
    paint(ctx,hub.state,4,"joy");
    ctx.restore();
    ctx.font = "68px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(data.rank.emoji, 520, 390);

    ctx.fillStyle = "#efe9ff";
    ctx.font = "46px 'Beyond Bits', monospace";
    ctx.fillText((translateRankName(data.rank,lang)).toUpperCase(), 400, 500);

    ctx.fillStyle = "#9ca3af";
    ctx.font = "28px sans-serif";
    ctx.fillText(`${data.points} points • ${data.streak} ${ui(lang,"RankGallery.day_streak")}`, 400, 555);

    ctx.fillStyle = "#95FFDF";
    ctx.font = "24px 'Beyond Bits', monospace";
    ctx.fillText("GO BEYOND", 400, 660);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "go-beyond-rank.png", { type: "image/png" });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          const shareRankName = translateRankName(data.rank,lang);
          await navigator.share({ files: [file], title: ui(lang,"RankGallery.my_go_beyond_rank"), text:ui(lang,"rank.share").replace("{rank}",shareRankName) });
          return;
        } catch {
          // fall through to download
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "go-beyond-rank.png";
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }, [data,lang,hub.state]);

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="skeleton h-40 rounded-3xl" />
        <div className="skeleton h-24 rounded-2xl" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="glass-strong rounded-3xl p-8 text-center space-y-3">
        <p className="text-3xl">⚠️</p>
        <p className="text-sm text-gray-400">{ui(lang,"RankGallery.couldn_t_load_your_rank_right")}</p>
        <button
          onClick={() => { setLoading(true); setLoadError(false); fetchRank().catch(() => setLoadError(true)).finally(() => setLoading(false)); }}
          className="px-5 py-2.5 rounded-xl bg-white/10 text-sm text-gray-200 active:scale-95 transition-transform"
        >
          {ui(lang,"RankGallery.retry")}
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-5">
      {/* Current rank badge, big and central */}
      <div className="bit-rank animate-fade-in glass-strong rounded-3xl p-6 text-center relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-20 rank-bg-shift"
          style={{ background: `radial-gradient(circle at 50% 0%, ${data.rank.color}, transparent 70%)` }}
        />
        <div className="relative">
          <div
            className="relative w-32 h-32 mx-auto rounded-3xl flex items-center justify-center text-7xl mb-4 rank-badge-float bit-badge"
            style={{ background: `${data.rank.color}22`, border: `1px solid ${data.rank.color}55`, boxShadow: `0 0 40px ${data.rank.color}44` }}
          >
            <span className="absolute -bottom-2 -right-7"><Sprite look={hub.state} size={80} pose="joy"/></span>
            <span className="bit-crown"><Pixel name="rank" size={32}/></span>{data.rank.emoji}
          </div>
          <p className="text-3xl font-extrabold tracking-wide" style={{ color: data.rank.color }}>{translateRankName(data.rank,lang)}</p>
          <p className="text-gray-400 text-sm mt-1">{animatedPoints} {ui(lang,"RankGallery.consistency_points")}</p>

          {data.nextRank ? (
            <div className="mt-5">
              <div className="flex justify-between items-baseline text-xs text-gray-500 mb-1.5">
                <span>{ui(lang,"RankGallery.to")} {translateRankName(data.nextRank,lang)} {data.nextRank.emoji}</span>
                <span className="text-base font-bold" style={{ color: data.rank.color }}>{data.progressPct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full progress-fill progress-shimmer"
                  style={{ width: `${data.progressPct}%`, background: `linear-gradient(90deg, ${data.rank.color}, ${data.nextRank.color})` }}
                />
              </div>
              <p className="text-[11px] text-gray-500 mt-1.5">{data.pointsIntoRank} / {data.pointsForNextRank} {ui(lang,"RankGallery.pts_toward_the_next_rank")}</p>
            </div>
          ) : (
            <p className="mt-4 text-sm font-medium" style={{ color: data.rank.color }}>
              {ui(lang,"RankGallery.max_rank_reached_you_went_plus")}
            </p>
          )}

          <button
            onClick={shareBadge}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-gray-200 active:scale-95 transition-transform"
          >
            {ui(lang,"RankGallery.share_my_badge")}
          </button>
        </div>
      </div>

      {/* How points work */}
      <div className="glass rounded-2xl p-4">
        <h3 className="text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2"><span>❓</span> {ui(lang,"RankGallery.how_do_i_earn_points")}</h3>
        <ul className="space-y-1.5 text-xs text-gray-400">
          <li>• <span className="text-white font-medium">+10 pts</span> — {ui(lang,"RankGallery.as_soon_as_a_workout_is")}</li>
          <li>• <span className="text-white font-medium">+7 pts</span> — {ui(lang,"RankGallery.as_soon_as_a_meal_is")}</li>
          <li>• <span className="text-white font-medium">+{data.questBonusPoints} pts</span> — {ui(lang,"RankGallery.bonus_if_you_complete_the_daily")}</li>
        </ul>
        <p className="text-[11px] text-gray-500 mt-2">{ui(lang,"RankGallery.points_are_cumulative_for_life_nothing")}</p>
      </div>

      {/* Daily Quest */}
      {data.todaysQuest && (
      <div className="glass-strong rounded-3xl p-5 relative overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-300 flex items-center gap-2">
            <span>⚔️</span> {ui(lang,"RankGallery.daily_quest")}
          </h3>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 font-medium">
            +{data.questBonusPoints} pts
          </span>
        </div>
        <div className="flex items-center gap-4">
          <ExerciseAnimation
            id={data.todaysQuest.id}
            size={72}
          />
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold">{lang === "fr" ? (EXERCISE_FR[data.todaysQuest.id]?.name || data.todaysQuest.name) : data.todaysQuest.name}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {data.todaysQuest.defaultSets}×{localReps(data.todaysQuest.defaultReps,lang)} · {translateDifficulty(data.todaysQuest.difficulty, lang)}
            </p>
          </div>
        </div>
        {!data.questDoneToday && <p className="text-xs text-gray-400 mt-3">{copy(lang)("standaloneQuest")}</p>}
        <button
          onClick={completeQuest}
          disabled={data.questDoneToday || completingQuest || !hub.ready || hub.busy}
          className={`w-full mt-4 py-3 rounded-xl font-medium text-sm transition-all active:scale-[0.98] ${
            data.questDoneToday
              ? "bg-primary-500/15 text-primary-400 border border-primary-500/30"
              : "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25"
          }`}
        >
          {data.questDoneToday ? (ui(lang,"RankGallery.quest_done_today")) : completingQuest ? "..." : (ui(lang,"RankGallery.mark_as_done"))}
        </button>
      </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="glass rounded-2xl p-3.5 text-center">
          <p className="text-xl font-bold text-white">{data.streak}</p>
          <p className="text-[10px] text-gray-500 mt-0.5 uppercase tracking-wide">{ui(lang,"RankGallery.current_streak")}</p>
        </div>
        <div className="glass rounded-2xl p-3.5 text-center">
          <p className="text-xl font-bold text-white">{data.totalFullDays}</p>
          <p className="text-[10px] text-gray-500 mt-0.5 uppercase tracking-wide">{ui(lang,"RankGallery.full_days")}</p>
        </div>
        <div className="glass rounded-2xl p-3.5 text-center">
          <p className="text-xl font-bold text-white">{data.totalActiveDays}</p>
          <p className="text-[10px] text-gray-500 mt-0.5 uppercase tracking-wide">{ui(lang,"RankGallery.active_days")}</p>
        </div>
      </div>
      <p className="text-xs text-gray-500 text-center px-4">
        {ui(lang,"RankGallery.a_full_day_includes_a_meal")}
      </p>

      {/* All ranks ladder */}
      <div>
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">{ui(lang,"RankGallery.rank_ladder")}</h3>
        <div className="space-y-2">
          {data.allRanks.map((r, i) => {
            const unlocked = i <= data.rankIndex;
            const current = i === data.rankIndex;
            return (
              <div
                key={r.key}
                className={`flex items-center gap-3 rounded-2xl p-3 transition-all duration-500 ${
                  current ? "glass-strong card-border-glow scale-[1.02]" : unlocked ? "glass" : "bg-white/[0.02] border border-white/5"
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0 transition-all ${!unlocked ? "grayscale opacity-40" : ""} ${current ? "rank-badge-float" : ""}`}
                  style={{ background: unlocked ? `${r.color}22` : "rgba(255,255,255,0.03)" }}
                >
                  {r.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${unlocked ? "text-white" : "text-gray-600"}`}>{translateRankName(r,lang)}</p>
                  <p className="text-[11px] text-gray-500">{r.threshold} {ui(lang,"RankGallery.pts_required")}</p>
                </div>
                {current && <span className="text-[10px] font-semibold px-2 py-1 rounded-full" style={{ background: `${r.color}22`, color: r.color }}>{ui(lang,"RankGallery.current")}</span>}
                {unlocked && !current && <span className="text-primary-400 text-sm">✓</span>}
                {!unlocked && <span className="text-gray-600 text-sm">🔒</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function GallerySection({ profileId }: { profileId: number }) {
  const { lang } = useLang();
  const [failed,fail]=useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [viewerPhoto, setViewerPhoto] = useState<Photo | null>(null);
  const [confirming, ask] = useState(false);
  const [deleting, lock] = useState(false);
  const [notice, notify] = useState<"removedPhoto" | "changedPhoto" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const tr = copy(lang);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { el.close(); document.body.style.overflow = before; };
  }, [viewerPhoto, preview]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const alreadyThisMonth = photos.some((p) => p.monthKey === currentMonthKey);

  const fetchPhotos = useCallback(async () => {
    try {
      const res = await fetch(`/api/gallery?profileId=${profileId}`);
      if(!res.ok)throw Error();
      const data = await res.json();
      fail(false);setPhotos(data.photos || []);
    } catch {
      fail(true);
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => { void Promise.resolve().then(fetchPhotos); }, [fetchPhotos]);

  function view(photo: Photo | null, prompt = false) {
    if (deleting || uploading) return;
    ask(prompt);
    notify(null);
    fail(false);
    setViewerPhoto(photo);
  }

  async function remove() {
    if (!viewerPhoto || !confirming || deleting) return;
    const {id,rev} = viewerPhoto;
    lock(true);
    fail(false);
    try {
      const res = await fetch("/api/gallery", {
        method: "DELETE", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({profileId,id,rev})
      });
      if (res.status === 409) {
        setViewerPhoto(null);
        notify("changedPhoto");
        await fetchPhotos();
        return;
      }
      if (!res.ok || (await res.json()).removed !== id) throw Error();
      setPhotos(items => items.filter(p => p.id !== id));
      setViewerPhoto(null);
      notify("removedPhoto");
    } catch { fail(true); } finally { lock(false); }
  }

  function resizeImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 900;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scale = maxDim / Math.max(width, height);
            width *= scale;
            height *= scale;
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("no canvas context"));
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = reject;
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = ""; notify(null);
    try{setPreview(await resizeImage(file));fail(false)}catch{fail(true)}
  }

  async function confirmUpload() {
    if (!preview) return;
    setUploading(true);
    try {
      const res=await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId, photoData: preview }),
      });
      if(!res.ok)throw Error();
      setPreview(null);
      await fetchPhotos();
    } catch{fail(true)} finally {
      setUploading(false);
    }
  }

  if (loading) return <div className="skeleton h-64 rounded-3xl" />;

  return (
    <div className="gb-photos space-y-5">
      {notice && <p role="status">{tr(notice)}</p>}
      <div className="glass-strong rounded-3xl p-6 text-center">
        {failed && !viewerPhoto && <button role="alert" onClick={fetchPhotos}>{copy(lang)("failed")}</button>}
        <span className="text-3xl block mb-2">📸</span>
        <h3 className="text-white font-semibold mb-1">{ui(lang,"RankGallery.photo_of_the_month")}</h3>
        <p className="text-gray-400 text-sm mb-4">
          {alreadyThisMonth
            ? (ui(lang,"RankGallery.you_already_added_your_photo_for"))
            : (ui(lang,"RankGallery.unlock_this_month_s_progress_photo"))}
        </p>
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white font-medium active:scale-95 transition-transform"
        >
          {alreadyThisMonth ? (ui(lang,"RankGallery.replace_this_month_s_photo")) : (ui(lang,"RankGallery.take_choose_a_photo"))}
        </button>
      </div>

      {preview && (
        <dialog ref={dialog} className="gb-photo-view" aria-label={ui(lang,"RankGallery.preview")}
          onCancel={e=>{e.preventDefault(); if(!uploading)setPreview(null)}}
          onClick={()=>{if(!uploading)setPreview(null)}}>
          <div className="glass-strong rounded-3xl p-5 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            {failed&&<p role="alert">{copy(lang)("error")}</p>}
            <NextImage unoptimized width={900} height={900} style={{height:"auto"}} src={preview} alt={ui(lang,"RankGallery.preview")} className="w-full rounded-2xl mb-4 max-h-80 object-cover" />
            <div className="flex gap-3">
              <button disabled={uploading} onClick={() => setPreview(null)} className="flex-1 py-3 rounded-xl glass text-gray-300">{ui(lang,"RankGallery.cancel")}</button>
              <button
                onClick={confirmUpload}
                disabled={uploading}
                className="flex-1 py-3 rounded-xl bg-primary-500 text-white font-medium disabled:opacity-60"
              >
                {uploading ? "..." : (ui(lang,"RankGallery.confirm"))}
              </button>
            </div>
          </div>
        </dialog>
      )}

      {viewerPhoto && (
        <dialog ref={dialog} className="gb-photo-view" aria-label={monthLabel(viewerPhoto.monthKey,lang)}
          onCancel={e=>{e.preventDefault(); view(null)}} onClick={() => view(null)}>
          <div className="gb-stack" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <strong>{monthLabel(viewerPhoto.monthKey, lang)}</strong>
              <button className="gb-btn" disabled={deleting} aria-label={tr("close")} onClick={() => view(null)}>✕</button>
            </div>
            <NextImage unoptimized width={900} height={900} src={viewerPhoto.photoData} alt={monthLabel(viewerPhoto.monthKey, lang)} className="w-full rounded-xl object-contain max-h-[45dvh]" />
            {failed && <p role="alert">{tr("error")}</p>}
            {confirming ? (
              <>
                <p>{tr("removePhotoConfirm")}</p>
                <div className="gb-row">
                  <button disabled={deleting} className="gb-btn" onClick={()=>{ask(false);fail(false)}}>{tr("cancel")}</button>
                  <button disabled={deleting} className="gb-btn gb-danger" onClick={remove}>
                    {tr(deleting?"loading":"deleteNow")}
                  </button>
                </div>
              </>
            ) : (
              <div className="gb-row">
                <button className="gb-btn" onClick={async()=>{
              if(!confirm(copy(lang)("sharePhoto")))return;
              try{
                const blob=await (await fetch(viewerPhoto.photoData)).blob();
                const files=[new File([blob],"go-beyond.jpg",{type:blob.type})];
                if(navigator.canShare?.({files}))await navigator.share({files});
                else{const a=document.createElement("a");a.href=viewerPhoto.photoData;a.download="go-beyond.jpg";a.click()}
              }catch(e){if(!(e instanceof DOMException&&e.name==="AbortError"))fail(true)}
                }}>{tr("share")}</button>
                <button className="gb-btn gb-danger" onClick={()=>ask(true)}>{tr("deletePhoto")}</button>
              </div>
            )}
          </div>
        </dialog>
      )}

      <div>
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">{ui(lang,"RankGallery.history")} ({photos.length})</h3>
        {photos.length === 0 ? (
          <div className="text-center py-10 glass rounded-2xl">
            <span className="text-3xl block mb-2">🗂️</span>
            <p className="text-gray-500 text-sm">{ui(lang,"RankGallery.no_photos_yet")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {photos.map((p) => (
              <div key={p.id} className="grid gap-1">
              <button
                onClick={() => view(p)}
                className="relative aspect-square rounded-2xl overflow-hidden group card-hover"
              >
                <NextImage unoptimized width={900} height={900} src={p.photoData} alt={monthLabel(p.monthKey, lang)} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                <span className="absolute bottom-2 left-2 text-[11px] text-white font-medium">{monthLabel(p.monthKey, lang)}</span>
              </button>
              <button className="gb-btn gb-danger" onClick={()=>view(p,true)}>
                {tr("deletePhoto")}
              </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
