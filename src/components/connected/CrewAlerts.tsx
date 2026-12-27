"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { post, useHub, useCopy } from "./Hub";
import { line, type CrewAlert } from "@/lib/connected/alerts";
import { crewText } from "@/lib/connected/crew";
import { notificationRequest } from "../RobotReminders";

type Signals = {
  items: CrewAlert[];
  serial: number;
  target?: CrewAlert;
  consume: () => void;
  viewed: (ids: number[]) => void;
  enabled: boolean;
  toggle: (enabled: boolean) => void;
};
const Context = createContext<Signals | null>(null);
export const useAlerts = () => useContext(Context)!;
export function Dot({ show }: { show: boolean }) {
  const { lang } = useCopy();
  return show ? (
    <i className="gb-unread" role="img" aria-label={crewText.unread[lang === "fr" ? 0 : 1]} />
  ) : null;
}
export function useViewed(alerts: CrewAlert[]) {
  const { viewed } = useAlerts();
  const ids = alerts.map((a) => a.id).join(",");
  useEffect(() => {
    if (!ids) return;
    function mark() {
      if (!document.hidden) viewed(ids.split(",").map(Number));
    }
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [ids, viewed]);
}
export function CrewSignals({ children, open }: { children: ReactNode; open: () => void }) {
  const { profileId, ready, state } = useHub(),
    { lang, tr } = useCopy();
  const key = "gb-crew-alerts-" + profileId;
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(key) !== "off";
    } catch {
      return true;
    }
  });
  const [items, set] = useState<CrewAlert[]>([]);
  const [notice, show] = useState<CrewAlert>();
  const [{ serial, target }, jump] = useState<{ serial: number; target?: CrewAlert }>({ serial: 0 });
  const consume = useCallback(() => jump((t) => (t.target ? { serial: t.serial } : t)), []);
  const pending = useRef(new Set<number>());
  const active = ready && state.confirmed;
  function toggle(on: boolean) {
    setEnabled(on);
    show(undefined);
    try {
      localStorage.setItem(key, on ? "on" : "off");
    } catch {}
  }
  const viewed = useCallback(
    (ids: number[]) => {
      const due = ids.filter((id) => !pending.current.has(id));
      if (!due.length) return;
      due.forEach((id) => pending.current.add(id));
      void post("/api/crew", { op: "readAlerts", profileId, ids: due })
        .then(() => {
          set((old) => old.filter((a) => !due.includes(a.id)));
          show((old) => (old && due.includes(old.id) ? undefined : old));
        })
        .catch(() => {})
        .finally(() => {
          due.forEach((id) => pending.current.delete(id));
        });
    },
    [profileId],
  );

  function go(target?: CrewAlert) {
    show(undefined);
    jump((prev) => ({ serial: prev.serial + 1, target }));
    open();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const announced = useRef(0);
  const receive = useEffectEvent((rows: CrewAlert[], id?: number, silent?: boolean) => {
    const fresh = rows.filter((a) => !pending.current.has(a.id));
    set((old) => (old.length === fresh.length && old.every((a, i) => a.id === fresh[i].id) ? old : fresh));
    const latest = fresh[0];
    if (id !== undefined) go(id === 0 ? latest : fresh.find((a) => a.id === id));
    if (!latest) {
      show(undefined);
      return;
    }
    let last = 0;
    try {
      last = Number(localStorage.getItem(key + "-last") || 0);
      if (last < latest.id) localStorage.setItem(key + "-last", String(latest.id));
    } catch {}
    if (enabled && !silent && id === undefined && latest.id > last && latest.id > announced.current)
      show(latest);
    if (latest.id > announced.current) window.dispatchEvent(new Event("gb-crew-update"));
    announced.current = Math.max(announced.current, latest.id);
  });
  useEffect(() => {
    if (!active) return;
    let alive = true,
      loading = false,
      requested: number | undefined,
      muted = false;
    const url = new URL(location.href);
    if (url.searchParams.get("crew") === "1") {
      requested = 0;
      url.searchParams.delete("crew");
      history.replaceState(null, "", url);
    }
    const refresh = async () => {
      if (loading || !alive || document.hidden || !navigator.onLine) return;
      loading = true;
      try {
        const rows = (await post("/api/crew", { profileId, op: "alerts" })) as CrewAlert[];
        if (alive) {
          receive(rows, requested, muted);
          requested = undefined;
          muted = false;
        }
      } catch {
        /* Retry on reconnect or the next visible check. */
      } finally {
        loading = false;
      }
    };
    const message = (e: MessageEvent) => {
      if (e.data?.type === "gb-crew-open") requested = Number(e.data.alert) || 0;
      else if (e.data?.type === "gb-crew") muted = true;
      else return;
      void refresh();
    };
    void refresh();
    const interval = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("gb-alerts", refresh);
    navigator.serviceWorker?.addEventListener("message", message);
    return () => {
      alive = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("gb-alerts", refresh);
      navigator.serviceWorker?.removeEventListener("message", message);
    };
  }, [active, profileId]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => show(undefined), 6300);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <Context.Provider value={{ items, serial, target, consume, viewed, enabled, toggle }}>
      {children}
      {notice && enabled && items.some((a) => a.id === notice.id) && (
        <aside role="status" className="gb-crew-toast">
          <button onClick={() => go(notice)}>
            <strong>Beyond Crew</strong>
            <span>{line(notice.kind, lang)}</span>
          </button>
          <button className="gb-btn" aria-label={tr("close")} onClick={() => show(undefined)}>
            ×
          </button>
        </aside>
      )}
    </Context.Provider>
  );
}

export function CrewNotificationSettings() {
  const { profileId } = useHub(),
    { lang, tr } = useCopy(),
    { enabled, toggle } = useAlerts();
  const w = (k: keyof typeof crewText) => crewText[k][lang === "fr" ? 0 : 1];
  const failed=tr("failed");
  const [key, setKey] = useState<string | null>(),
    [on, setOn] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      if (!("Notification" in window) || !("PushManager" in window) || !("serviceWorker" in navigator))
        return null;
      const res = await fetch("/api/reminders");
      if (!res.ok) throw Error();
      const { publicKey } = await res.json();
      if (!publicKey) return null;
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (sub) {
        const data = await notificationRequest("crew-sync", profileId, lang, sub);
        if (active) setOn(data.enabled);
      }
      return publicKey as string;
    }
    load()
      .then((k) => {
        if (active) setKey(k);
      })
      .catch(() => {
        if (active) fail(failed);
      });
    return () => {
      active = false;
    };
  }, [profileId, lang, failed]);
  async function change() {
    if (!key || busy) return;
    wait(true);
    fail("");
    try {
      if (!on && (await Notification.requestPermission()) !== "granted") {
        fail(w("pushBlocked"));
        return;
      }
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.active) throw Error();
      let sub = await reg.pushManager.getSubscription();
      if (!on && !sub)
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
            c.charCodeAt(0),
          ),
        });
      if (!sub) throw Error();
      const saved = await notificationRequest(on ? "crew-off" : "crew-on", profileId, lang, sub);
      setOn(saved.enabled);
    } catch {
      fail(tr("failed"));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="gb-card gb-stack">
      <p>{w("alertHelp")}</p>
      <label>
        <input type="checkbox" checked={enabled} onChange={(e) => toggle(e.target.checked)} />
        {w("inApp")}
      </label>
      <div className="gb-row">
        <strong>{w("onDevice")}</strong>
        {key && (
          <button className="gb-btn" aria-pressed={on} disabled={busy} onClick={change}>
            {w(on ? "deactivate" : "activate")}
          </button>
        )}
      </div>
      {key === null && <small>{w("deviceHelp")}</small>}
      {key === undefined && !error && <small>{tr("loading")}</small>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
