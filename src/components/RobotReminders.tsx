"use client";
import { ui } from "@/lib/ui-copy";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { messages } from "@/lib/reminders";
import Sprite from "./connected/Sprite";
import { useHub } from "./connected/Hub";
import { localAlertKey } from "@/lib/connected/monthly";
import { say, copy } from "@/lib/connected/copy";

export async function notificationRequest(action: string, profileId: number, lang: string, device?: PushSubscription) {
  const res = await fetch("/api/reminders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, profileId, lang, device }),
  });
  if (!res.ok) throw Error();
  return res.json();
}

export function RobotReminders({ profileId }: { profileId: number }) {
  const { lang } = useLang();
  const { state } = useHub();
  const [enabled, setEnabled] = useState(false),
    [busy, setBusy] = useState(true);
  const [publicKey, setKey] = useState<string | null>();
  const local = publicKey === null;
  const [notice, setNotice] = useState("");
  const [example, setExample] = useState(-1);
  useEffect(() => {
    let active = true;
    async function sync() {
      if (!(
        "serviceWorker" in navigator &&
        "Notification" in window &&
        "showNotification" in ServiceWorkerRegistration.prototype
      )) {
        if (active) setNotice(ui(lang, "RobotReminders.notifications_unavailable_here_on_iphone"));
        return;
      }
      const response = await fetch("/api/reminders");
      if (!response.ok) throw Error();
      const { publicKey } = await response.json();
      if (!active) return;
      if (!publicKey || !("PushManager" in window)) {
        setKey(null);
        setEnabled(
          Notification.permission === "granted" && localStorage.getItem(localAlertKey(profileId)) === "1",
        );
        return;
      }
      setKey(publicKey);
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const data = await notificationRequest("sync", profileId, lang, sub);
        if (active) setEnabled(data.enabled);
      }
    }
    sync()
      .catch(() => {
        if (active) setNotice(ui(lang, "RobotReminders.could_not_check_reminders"));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [profileId, lang]);
  async function toggle() {
    setBusy(true);
    setNotice("");
    try {
      if (enabled) {
        if (local) {
          localStorage.removeItem(localAlertKey(profileId));
          setEnabled(false);
          setExample(-1);
          return;
        }
        await notificationRequest("off", profileId, lang);
        setEnabled(false);
        setExample(-1);
        // The browser subscription can still be used by separately enabled Crew alerts.
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") {
        setNotice(ui(lang, "RobotReminders.allow_notifications_in_your_browser"));
        return;
      }
      if (local) {
        localStorage.setItem(localAlertKey(profileId), "1");
        setEnabled(true);
        setExample(0);
        return;
      }
      if (!publicKey) return;
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<never>((_, reject) => setTimeout(reject, 8000)),
      ]);
      const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
        c.charCodeAt(0),
      );
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      await notificationRequest("on", profileId, lang, sub);
      try {
        localStorage.removeItem(localAlertKey(profileId));
      } catch {}
      setEnabled(true);
      setExample(0);
    } catch {
      setNotice(ui(lang, "RobotReminders.could_not_update_reminders_check"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="glass p-4 space-y-3">
      <div className="flex items-center gap-3">
        <button
          className="gb-wave"
          aria-label={ui(lang, "RobotReminders.preview_next_message")}
          onClick={() => setExample((example + 1) % 5)}
        >
          <Sprite look={state} size={40} />
        </button>
        <h3 className="flex-1">
          {ui(lang, local ? "RobotReminders.wrapped" : "RobotReminders.robot_reminders")}
        </h3>
        <button
          type="button"
          className="btn-primary px-3 py-2"
          aria-pressed={enabled}
          disabled={busy || publicKey === undefined}
          onClick={toggle}
        >
          {enabled ? ui(lang, "RobotReminders.turn_off") : ui(lang, "RobotReminders.turn_on")}
        </button>
      </div>
      <p className="text-sm text-gray-300">
        {ui(lang, local ? "RobotReminders.wrapped_here" : "RobotReminders.up_to_reminders_per_week")}
      </p>
      {example >= 0 && (
        <p key={example} className="gb-bubble" aria-live="polite">
          {local
            ? copy(lang)("wrappedReady")
            : example % 2
              ? messages[lang][example]
              : say(state.robot, lang, [1, 1, 3, 3, 2][example])}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}

export function RobotToast() {
  const { state } = useHub();
  const [body, setBody] = useState("");
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let timer: number;
    function show(text: string) {
      setBody(text);
      clearTimeout(timer);
      timer = window.setTimeout(() => setBody(""), 8500);
    }
    function receive(e: MessageEvent) {
      if (e.data?.type === "gb-reminder") show(e.data.body);
    }
    const url = new URL(location.href);
    if (url.searchParams.has("robot")) {
      const id = Number(url.searchParams.get("robot"));
      if (Number.isInteger(id) && id >= 0 && id < 5)
        show(messages[localStorage.getItem("gb_lang") === "en" ? "en" : "fr"][id]);
      url.searchParams.delete("robot");
      history.replaceState(null, "", url);
    }
    navigator.serviceWorker.addEventListener("message", receive);
    return () => {
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener("message", receive);
    };
  }, []);
  return body ? (
    <button className="gb-toast" onClick={() => setBody("")}>
      <span className="gb-wave">
        <Sprite look={state} size={46} />
      </span>
      <span className="gb-bubble">{body} ×</span>
    </button>
  ) : null;
}
