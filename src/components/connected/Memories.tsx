"use client";
import { useEffect, useState, useRef } from "react";
import { copy, say, type Key } from "@/lib/connected/copy";
import type { Card, Recap, Session, Metric } from "@/lib/connected/model";
import { metrics, statLines, look } from "@/lib/connected/model";
import { localAlertKey, monthName, type MonthlyRecap } from "@/lib/connected/monthly";
import { exercises } from "@/lib/exercises-db";
import { translateExercise } from "@/lib/exercise-i18n";
import type { Lang } from "@/lib/i18n";
import { RANKS, translateRankName } from "@/lib/ranks";
import { scene } from "@/lib/connected/scene";
import { useCopy, useHub } from "./Hub";
import Sprite from "./Sprite";
import { FriendCard } from "./Sharing";
import { activeMs, clock } from "@/lib/connected/time";
export type Memory = { id: number; kind: "robot" | "wrapped"; card: Card; at: string };
type History = Session & { ended: string; energy: number | null };

function metricValue(key: string, value: string, lang: Lang) {
  if (key === "energy") return "≈ " + Number(value).toLocaleString(lang) + " kcal";
  if (key === "favorite") {
    const ex = exercises.find((e) => e.id === value);
    return ex ? translateExercise(ex, lang).name : "—";
  }
  if (key === "rank") return translateRankName(RANKS[Number(value)], lang);
  return value;
}
function labels(card: Card, lang: Lang) {
  return card.lines.map((l) => {
    const [key, value] = l.split(" ");
    return copy(lang)(key as Key) + " · " + metricValue(key, value, lang);
  });
}
function drawFrame(card: Card, lang: Lang, canvas: HTMLCanvasElement, t = 8) {
  const art = document.createElement("canvas");
  art.width = 240;
  art.height = 120;
  scene(
    art.getContext("2d")!,
    card.look,
    t,
    t < 24 ? "wave" : "joy",
    card.period?.length === 4 ? "annual" : "sky",
  );

  const c = canvas.getContext("2d")!;
  c.setTransform(canvas.width / 1080, 0, 0, canvas.height / 1920, 0, 0);
  c.imageSmoothingEnabled = false;
  const gradient = c.createLinearGradient(0, 0, 0, 1920);
  gradient.addColorStop(0, "#301f55");
  gradient.addColorStop(0.53, "#0e1028");
  gradient.addColorStop(1, "#412257");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1080, 1920);
  c.fillStyle = "#c7afff";
  for (let i = 0; i < 110; i++) c.fillRect(25 + ((i * 197) % 1020), 50 + ((i * 313) % 1820), 4, 4);
  c.drawImage(art, -420, 340, 1920, 960);
  c.textAlign = "center";
  const line = (txt: string, y: number, size: number, color: string) => {
    c.fillStyle = color;
    c.font = size + "px 'Beyond Bits',monospace";
    c.fillText(txt, 540, y, 950);
  };
  line("GO BEYOND", 170, 94, "#fff4cd");
  line(card.period ? "WRAPPED · " + card.period : "ROBOLAB", 276, 62, "#8dffdf");
  line(card.look.robot + " · " + copy(lang)("stage") + " " + card.look.stage, 1260, 74, "#fff4cd");
  labels(card, lang).forEach((l, i) => line(l, 1370 + i * 88, 54, "#a0ffeb"));
  line(copy(lang)("tagline"), 1800, 52, "#ff9da7");
}
function render(card: Card, lang: Lang) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  drawFrame(card, lang, canvas, 32);
  return canvas.toDataURL("image/png");
}
function VideoExport({ card }: { card: Card }) {
  const { lang, tr } = useCopy();
  const [recording, set] = useState(false),
    [error, fail] = useState(false);
  const stop = useRef<null | (() => void)>(null);
  useEffect(
    () => () => {
      stop.current?.();
    },
    [],
  );
  if (
    typeof MediaRecorder === "undefined" ||
    !MediaRecorder.isTypeSupported("video/webm") ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return null;
  function record() {
    const canvas = document.createElement("canvas");
    canvas.width = 540;
    canvas.height = 960;
    let frames = 0,
      interval = 0;
    let stream: MediaStream | null = null;
    try {
      stream = canvas.captureStream(12);
      const encoder = new MediaRecorder(stream, { mimeType: "video/webm", videoBitsPerSecond: 1300000 });
      const parts: Blob[] = [];
      const cleanup = () => {
        clearInterval(interval);
        stream?.getTracks().forEach((t) => t.stop());
        stop.current = null;
      };
      stop.current = () => {
        encoder.onstop = null;
        if (encoder.state !== "inactive") encoder.stop();
        cleanup();
      };
      encoder.ondataavailable = (e) => parts.push(e.data);
      encoder.onerror = () => {
        stop.current?.();
        fail(true);
        set(false);
      };
      encoder.onstop = () => {
        cleanup();
        set(false);
        const file = new Blob(parts, { type: "video/webm" });
        if (!file.size) {
          fail(true);
          return;
        }
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = "go-beyond.webm";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      };
      fail(false);
      set(true);
      encoder.start();
      interval = window.setInterval(() => {
        if (document.hidden) {
          stop.current?.();
          set(false);
          fail(true);
          return;
        }
        drawFrame(card, lang, canvas, frames++);
        if (frames === 60) {
          clearInterval(interval);
          encoder.stop();
        }
      }, 1000 / 12);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      set(false);
      fail(true);
    }
  }
  return (
    <>
      <button className="gb-btn" disabled={recording} onClick={record}>
        {tr(recording ? "encoding" : "video")}
      </button>
      {error && <p role="alert">{tr("shareFail")}</p>}
    </>
  );
}
export function CardView({ card, controls = false }: { card: Card; controls?: boolean }) {
  const { lang, tr } = useCopy(),
    [fail, set] = useState(false);
  const share = async () => {
    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        const data = render(card, lang).split(",")[1];
        if (!data) reject();
        else resolve(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/png" }));
      });
      const files = [new File([blob], "go-beyond.png", { type: "image/png" })];
      if (!navigator.canShare?.({ files })) throw Error();
      await navigator.share({ files });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) set(true);
    }
  };
  return (
    <div className="gb-card gb-stack text-center">
      <strong>{card.period ? "Wrapped · " + card.period : card.look.robot}</strong>
      <Sprite look={card.look} mode={card.period?.length === 4 ? "annual" : "sky"} still />
      <small>
        {card.look.robot} · {tr("stage")} {card.look.stage}
      </small>
      {labels(card, lang).map((l) => (
        <p key={l}>{l}</p>
      ))}
      {controls && (
        <div className="gb-row">
          <button
            className="gb-btn"
            onClick={() => {
              const a = document.createElement("a");
              a.href = render(card, lang);
              a.download = "go-beyond.png";
              a.click();
            }}
          >
            {tr("download")}
          </button>
          <button className="gb-btn" onClick={share}>
            {tr("share")}
          </button>
        </div>
      )}
      {controls && card.period && <VideoExport card={card} />}
      {fail && <p role="alert">{tr("shareFail")}</p>}
    </div>
  );
}
function Show({ period, recap }: { period: string; recap: Recap }) {
  const { state, send, busy } = useHub(),
    { tr, lang } = useCopy();
  const [selected, select] = useState<Metric[]>([]),
    [saved, mark] = useState(false);
  if (!recap.blocks && !recap.sessions) return <p role="status">{tr("emptyStats")}</p>;
  const lines = statLines(recap, selected);
  const values = Object.fromEntries(statLines(recap, metrics).map((line) => line.split(" ")));
  const annual = period.length === 4;
  return (
    <section className="gb-stack gb-wrap">
      <div className="gb-stage">
        <Sprite mode={annual ? "annual" : "sky"} look={state} pose="joy" />
      </div>
      <p>{say(state.robot, lang, 6)}</p>
      <dl className="gb-metrics">
        {metrics.map((key, i) => (
          <div key={key} style={{ animationDelay: i * 100 + "ms" }}>
            <dt>{tr(key)}</dt>
            <dd>{values[key] !== undefined ? metricValue(key, values[key], lang) : "—"}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary>{tr("statsMethod")}</summary>
        <p>{tr(annual ? "annualScore" : "monthScore")}</p>
        <small>{tr("statsInfo")}</small>
      </details>
      <details className="gb-export">
        <summary>{tr("makeCard")}</summary>
        <div className="gb-stack">
          <p>{tr("statsPrivate")}</p>
          {metrics.map(
            (k) =>
              values[k] !== undefined && (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={selected.includes(k)}
                    onChange={() => {
                      mark(false);
                      select((cur) => (cur.includes(k) ? cur.filter((item) => item !== k) : [...cur, k]));
                    }}
                  />{" "}
                  {tr(k)}
                </label>
              ),
          )}
          <CardView card={{ look: look(state), period, lines }} controls />
          {!state.unlocked.includes("comet") && <p>{tr("gift")}</p>}
          <button
            className="gb-action"
            disabled={busy || saved}
            onClick={async () => {
              if (await send("memory", { period, metrics: selected, lines })) {
                mark(true);
              }
            }}
          >
            {tr(saved ? "saved" : "keep")}
          </button>
        </div>
      </details>
    </section>
  );
}

async function monthlyAlert(profileId: number, period: string, lang: Lang) {
  if (!("serviceWorker" in navigator && "Notification" in window) || Notification.permission !== "granted")
    return;
  const local = localStorage.getItem(localAlertKey(profileId)) === "1";
  const reg = local ? await navigator.serviceWorker.ready : await navigator.serviceWorker.getRegistration();
  if (!reg) return;
  const tag = "gb-wrapped-" + period;
  const alerts = await reg.getNotifications?.({ tag });
  if (local && !alerts?.length) {
    await reg.showNotification("GO BEYOND", {
      body: copy(lang)("wrappedReady") + " · " + monthName(period, lang),
      tag,
      icon: "/icons/arcade-192.png",
      data: { type: "gb-wrapped", period },
    });
  } else alerts?.forEach((n) => n.close());
}

export function MonthlyDialog({ data, close }: { data: MonthlyRecap; close: () => void }) {
  const { read, error, profileId } = useHub(),
    { lang, tr } = useCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  const { period, receipt, recap } = data;
  useEffect(() => {
    const el = dialog.current!;
    const prior = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    let active = true,
      timer = 0,
      tries = 0;
    async function acknowledge() {
      try {
        await read("wrappedOpened", { receipt });
      } catch {
        if (active && ++tries <= 3) timer = window.setTimeout(acknowledge, 2500 * tries);
      }
    }
    void acknowledge();
    void monthlyAlert(profileId, period, lang).catch(() => {});
    return () => {
      active = false;
      clearTimeout(timer);
      el.close();
      document.body.style.overflow = prior;
    };
  }, [period, receipt, read, profileId, lang]);
  return (
    <dialog
      className="gb-lab gb-monthly"
      ref={dialog}
      aria-labelledby="gb-monthly-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="gb-top gb-row">
        <div>
          <small role="status">{tr("wrappedReady")}</small>
          <h2 id="gb-monthly-title">{monthName(period, lang)}</h2>
        </div>
        <button type="button" className="gb-close" aria-label={tr("close")} onClick={close}>
          ×
        </button>
      </div>
      <div className="gb-body gb-stack">
        <Show period={period} recap={recap} />
        {data.annual && (
          <section className="gb-stack">
            <h3>
              {tr("annualReview")} · {period.slice(0, 4)}
            </h3>
            <Show period={period.slice(0, 4)} recap={data.annual} />
          </section>
        )}
        {error && <p role="alert">{tr(error)}</p>}
      </div>
    </dialog>
  );
}

type Filter = "all" | "robot" | "wrapped" | "photos";
export function Collection({ photos }: { photos?: React.ReactNode }) {
  const { tr } = useCopy();
  const { state } = useHub();
  const [kind, pick] = useState<Filter>("all");
  const filters: Filter[] = photos ? ["all", "photos", "robot", "wrapped"] : ["all", "robot", "wrapped"];
  return (
    <div className="gb-stack">
      <section className="gb-collection gb-stack">
        <div className="gb-gallery-heading">
          <h3>Go Beyond Gallery</h3>
          {photos && (
            <button
              className="gb-btn"
              aria-label={tr("arcade")}
              onClick={() => window.dispatchEvent(new Event("gb-arcade"))}
            >
              <Sprite look={state} size={38} />
              {tr("arcade")}
            </button>
          )}
        </div>
        <div className="gb-tabs gb-filters">
          {filters.map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => pick(k)}>
              {tr(k === "wrapped" ? "cards" : k)}
            </button>
          ))}
        </div>
        {kind !== "photos" && <MemoryList key={kind} kind={kind} showEmpty={!photos || kind !== "all"} />}
      </section>
      {(kind === "all" || kind === "photos") && photos}
    </div>
  );
}

function MemoryList({ kind, showEmpty }: { kind: Exclude<Filter, "photos">; showEmpty: boolean }) {
  const { read } = useHub(),
    { tr, lang } = useCopy();
  const [list, set] = useState<Memory[] | null>(null),
    [failed, fail] = useState(false);
  const [cursor, next] = useState<number | null>(null);
  const [pending, confirm] = useState<number | null>(null),
    [working, wait] = useState(false),
    [removed, mark] = useState(false);
  async function erase(id: number) {
    if (working || pending !== id) return;
    wait(true);
    fail(false);
    try {
      await read("deleteCapture", { memory: id });
      set((rows) => rows?.filter((item) => item.id !== id) ?? null);
      confirm(null);
      mark(true);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    let active = true;
    read<Memory[]>("memories", { kind })
      .then((data) => {
        if (active) {
          set(data);
          next(data.length === 30 ? data[29].id : null);
        }
      })
      .catch(() => fail(true));
    return () => {
      active = false;
    };
  }, [read, kind]);
  return (
    <>
      {removed && <small role="status">{tr("removedCapture")}</small>}
      {failed ? (
        <p role="alert">{tr("failed")}</p>
      ) : !list ? (
        <p>{tr("loading")}</p>
      ) : showEmpty && !list.length ? (
        <p>{tr(kind === "robot" ? "noRobots" : kind === "wrapped" ? "noWrapped" : "noCards")}</p>
      ) : null}
      {list
        ?.filter((m) => kind === "all" || m.kind === kind)
        .map((m) => (
          <div className="gb-stack" key={m.id}>
            <small>{new Date(m.at).toLocaleDateString(lang)}</small>
            <CardView card={m.card} controls />
            <FriendCard memory={m.id} />
            {m.kind === "robot" &&
              (pending === m.id ? (
                <div className="gb-stack gb-quote">
                  <p>{tr("confirmCapture")}</p>
                  <div className="gb-row">
                    <button className="gb-btn" disabled={working} onClick={() => confirm(null)}>
                      {tr("cancel")}
                    </button>
                    <button className="gb-btn gb-danger" disabled={working} onClick={() => erase(m.id)}>
                      {tr("deleteCapture")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="gb-btn gb-danger"
                  disabled={working}
                  onClick={() => {
                    mark(false);
                    confirm(m.id);
                  }}
                >
                  {tr("deleteCapture")}
                </button>
              ))}
          </div>
        ))}
      {cursor && list && (
        <button
          className="gb-btn"
          disabled={working}
          onClick={async () => {
            wait(true);
            fail(false);
            try {
              const data = await read<Memory[]>("memories", { before: cursor, kind });
              set(list.concat(data));
              next(data.length === 30 ? data[29].id : null);
            } catch {
              fail(true);
            } finally {
              wait(false);
            }
          }}
        >
          {tr("more")}
        </button>
      )}
    </>
  );
}
export default function Memories() {
  const { read, send, busy } = useHub(),
    { lang, tr } = useCopy();
  const [failed, fail] = useState(false);
  const [history, list] = useState<History[]>([]),
    [revision, refresh] = useState(0);
  useEffect(() => {
    read<History[]>("history")
      .then(list)
      .catch(() => fail(true));
  }, [read]);
  return (
    <div className="gb-stack">
      <h3>Beyond Memories</h3>
      {failed && <p role="alert">{tr("failed")}</p>}
      <button
        className="gb-btn"
        disabled={busy}
        onClick={async () => {
          if (await send("memory")) refresh((i) => i + 1);
        }}
      >
        {tr("capture")}
      </button>
      <Collection key={revision} />
      {!!history.length && (
        <>
          <h3>{tr("history")}</h3>
          {history.map((row) => (
            <div className="gb-card" key={row.id}>
              <small>{new Date(row.started).toLocaleString(lang)}</small>
              <p>{row.plan}</p>
              <p>
                {row.count ? `${tr("log")} · ${row.count}` : tr("emptySession")} · {clock(activeMs(row))}
                {row.energy != null && <> · ≈ {row.energy} kcal</>}
              </p>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
