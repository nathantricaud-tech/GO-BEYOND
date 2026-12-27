"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { initial, palettes, type Snapshot } from "@/lib/connected/model";
import { copy, say, stages, type Key } from "@/lib/connected/copy";
import { useLang } from "@/lib/i18n";
import Sprite from "./Sprite";
import MonthlyWrapped from "./MonthlyWrapped";
import { CrewSignals } from "./CrewAlerts";
import { crewText } from "@/lib/connected/crew";
const Lab = dynamic(() => import("./Lab"));
type Data = Record<string, unknown>;
type Area = "studio" | "crew" | "memories";
type Hub = Snapshot & {
  profileId: number;
  send: (op: string, data?: Data) => Promise<boolean>;
  area: Area;
  read: <T>(op: string, data?: Data) => Promise<T>;
  ready: boolean;
  busy: boolean;
  error: Key | null;
  goTrain: () => void;
};
const Context = createContext<Hub | null>(null);
export function useHub() {
  return useContext(Context)!;
}
export function useCopy() {
  const { lang } = useLang();
  return { lang, tr: copy(lang) };
}
export async function post(url: string, data: Data) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    keepalive: data.op === "wrappedOpened",
    signal: AbortSignal.timeout(18000),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
export function Provider({
  profileId,
  avatar,
  children,
  tab,
  goLab,
  goTrain,
}: {
  profileId: number;
  avatar?: string | null;
  children: ReactNode;
  tab: string;
  goLab: () => void;
  goTrain: () => void;
}) {
  const { tr, lang } = useCopy();
  const [snap, setSnap] = useState<Snapshot>(() => ({
    version: 0,
    state: initial(avatar ?? null),
    session: null,
  }));
  const [area, open] = useState<Area | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Key | null>(null);
  const current = useRef(snap),
    chain = useRef(Promise.resolve(true));
  const pending = useRef(new Map<string, { requestId: string; version: number }>());
  const read = useCallback(
    <T,>(op: string, data: Data = {}) => post("/api/connected", { ...data, profileId, op }) as Promise<T>,
    [profileId],
  );
  const send = useCallback(
    (op: string, data: Data = {}) => {
      const task = async () => {
        if (op === "visit" && current.current.state.visits.includes(String(data.place))) return true;
        const key = JSON.stringify([op, data]);
        const receipt = pending.current.get(key) ?? {
          version: current.current.version,
          requestId: crypto.randomUUID(),
        };
        const body = { ...receipt, ...data };
        const accept = (s: Snapshot) => {
          current.current = s;
          setSnap(s);
        };
        setBusy(true);
        try {
          const result = await read<Snapshot>(op, body);
          pending.current.delete(key);
          accept(result);
          setError(null);
          return true;
        } catch (e) {
          if (op !== "sync" && op !== "game" && !(e instanceof Error && /^4/.test(e.message)))
            pending.current.set(key, receipt);
          else pending.current.delete(key);
          if (e instanceof Error && e.message === "409") {
            try {
              accept(await read<Snapshot>("sync"));
            } catch {}
            setError("conflict");
          } else setError(op === "sync" ? "failed" : "error");
          return false;
        } finally {
          setBusy(false);
        }
      };
      chain.current = chain.current.then(task, task);
      return chain.current;
    },
    [read],
  );
  useEffect(() => {
    function sync() {
      void send("sync");
    }
    sync();
    const events = ["focus", "online", "gb-rank-sync"];
    events.forEach((e) => window.addEventListener(e, sync));
    return () => events.forEach((e) => window.removeEventListener(e, sync));
  }, [send]);
  const ready = snap.version > 0;
  useEffect(() => {
    if (!ready) return;
    if (tab === "lab") void send("visit", { place: area ?? "studio" });
    else if (["training", "progress"].includes(tab)) void send("visit", { place: tab });
  }, [tab, send, ready, area]);
  const { state } = snap;
  useEffect(() => {
    const root = document.documentElement;
    const [hi, mid, lo, shade, light] = palettes[state.robot];
    const tokens = {
      "--bit-ink": hi,
      "--bit-trim": light,
      "--color-primary-500": lo,
      "--color-primary-400": hi,
      "--color-primary-600": shade,
      "--color-primary-700": shade,
      "--color-accent-300": light,
      "--gb-glow": mid,
    };
    for (const [k, v] of Object.entries(tokens)) root.style.setProperty(k, v);
    if (state.motion !== "on") root.dataset.quiet = state.motion;
    else delete root.dataset.quiet;
    return () => {
      for (const k of Object.keys(tokens)) root.style.removeProperty(k);
      delete root.dataset.quiet;
    };
  }, [state.robot, state.motion]);
  const [evolved, reveal] = useState(false);
  const prevStage = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const before = prevStage.current;
    prevStage.current = state.stage;
    if (before === null || before >= state.stage || state.motion === "off") return;
    const enter = window.setTimeout(() => reveal(true), 100);
    const exit = window.setTimeout(() => reveal(false), 3500);
    return () => {
      clearTimeout(enter);
      clearTimeout(exit);
    };
  }, [state.stage, ready, state.motion]);
  const [skip, setSkip] = useState(false);
  const show = ready && !state.confirmed && !skip && tab !== "lab";
  if (tab !== "lab" && area !== null) open(null);
  return (
    <Context.Provider
      value={{
        ...snap,
        profileId,
        read,
        send,
        ready,
        busy,
        error,
        area: area ?? "studio",
        goTrain: () => {
          open(null);
          goTrain();
        },
      }}
    >
      <CrewSignals
        open={() => {
          open("crew");
          goLab();
        }}
      >
        {children}
        {ready && <MonthlyWrapped blocked={show || !!snap.session || evolved} />}
        {evolved && !show && !snap.session && (
          <button className="gb-notice" onClick={() => reveal(false)}>
            <Sprite pose="joy" look={state} />
            {tr("evolves")} · {stages[state.robot][lang][state.stage - 1]}
          </button>
        )}
        {ready && (
          <PlanNotice
            profileId={profileId}
            view={() => {
              open("crew");
              goLab();
            }}
          />
        )}
        {error && !show && (
          <button role="alert" className="gb-notice" onClick={() => send("sync")}>
            {tr(error)} · {tr("retry")}
          </button>
        )}
        {show && (
          <Lab
            start="studio"
            close={() => {
              open(null);
              setSkip(true);
            }}
          />
        )}
      </CrewSignals>
    </Context.Provider>
  );
}
export function HomeCompanion() {
  const { state, ready } = useHub(),
    { tr, lang } = useCopy();
  const [line, set] = useState(0);
  useEffect(() => {
    if (!line) return;
    const timeout = setTimeout(() => set(0), 3800);
    return () => clearTimeout(timeout);
  }, [line]);
  if (!ready) return null;
  const title = `${state.name || state.robot} · ${tr("stage")} ${state.stage}`;
  return (
    <>
      <button className="gb-home-bot" aria-label={title} title={title} onClick={() => set((i) => i + 1)}>
        <Sprite size={54} look={state} pose={line ? "wave" : "idle"} />
      </button>
      {line > 0 && (
        <button className="gb-home-bubble" aria-live="polite" onClick={() => set(0)}>
          <b>{title}</b> {say(state.robot, lang, [1, 3, 6, 2][(line - 1) % 4])}
        </button>
      )}
    </>
  );
}

export function Banner({ chef = false }: { chef?: boolean }) {
  const { state } = useHub(),
    { tr, lang } = useCopy();
  const [line, set] = useState(0);
  return (
    <section className="gb-panel gb-banner">
      <button className="gb-avatar" aria-label={state.robot} onClick={() => set((i) => i + 1)}>
        <Sprite look={state} pose={chef ? "cook" : line % 2 ? "wave" : "idle"} size={120} />
      </button>
      <div className="gb-stack">
        <strong>
          {state.name || state.robot}{" "}
          <small>
            {" "}
            · {tr("stage")} {state.stage}
          </small>
        </strong>
        <p aria-live="polite">{say(state.robot, lang, chef ? 5 : [1, 3, 6, 2][line % 4])}</p>
      </div>
    </section>
  );
}

function PlanNotice({ profileId, view }: { profileId: number; view: () => void }) {
  const { lang } = useLang();
  const [item, set] = useState<{ id: number; starts: string } | null>(null);
  useEffect(() => {
    let active = true;
    const check = async () => {
      if (document.hidden) return;
      try {
        const data = await post("/api/crew", { op: "reminders", profileId });
        if (active)
          set(data && !sessionStorage.getItem("gb-plan-" + profileId + "-" + data.id) ? data : null);
      } catch {
        if (active) set(null);
      }
    };
    void check();
    const id = setInterval(check, 120000);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      clearInterval(id);
      window.removeEventListener("focus", check);
    };
  }, [profileId]);
  if (!item) return null;
  return (
    <button
      className="gb-notice"
      onClick={() => {
        sessionStorage.setItem("gb-plan-" + profileId + "-" + item.id, "1");
        set(null);
        view();
      }}
    >
      {crewText.scheduled[lang === "fr" ? 0 : 1]} ·{" "}
      {new Date(item.starts).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })} ›
    </button>
  );
}
