"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useHub, useCopy, post } from "./Hub";
import { crewText, type Thread, type Link } from "@/lib/connected/crew";
import { useAlerts, useViewed } from "./CrewAlerts";
import Sprite from "./Sprite";

export function useWords() {
  const { lang } = useCopy();
  return (key: keyof typeof crewText) => crewText[key][lang === "fr" ? 0 : 1];
}

export function Stream({ last, children }: { last?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [last]);
  return (
    <div
      ref={ref}
      className="gb-thread"
      role="log"
      aria-live="polite"
      onScroll={(e) => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
      }}
    >
      {children}
    </div>
  );
}

export function Composer({
  busy,
  send,
  personal = false,
  extra,
}: {
  busy: boolean;
  send: (text: string) => Promise<boolean>;
  personal?: boolean;
  extra?: ReactNode;
}) {
  const [body, edit] = useState("");
  const sending = useRef(false);
  const w = useWords();
  return (
    <form
      className="gb-compose"
      onSubmit={async (e) => {
        e.preventDefault();
        const text = body.trim();
        if (!text || busy || sending.current) return;
        sending.current = true;
        try {
          if (await send(text)) edit((previous) => (previous === body ? "" : previous));
        } finally {
          sending.current = false;
        }
      }}
    >
      {extra}
      <input
        enterKeyHint="send"
        autoComplete="off"
        maxLength={350}
        aria-label={w(personal ? "directInput" : "message")}
        placeholder={w("messageHint")}
        value={body}
        onChange={(e) => edit(e.target.value)}
      />
      <button className="gb-action" type="submit" disabled={busy || !body.trim()} aria-label={w("send")}>
        <svg viewBox="0 0 16 16" width="21" height="21" aria-hidden fill="currentColor">
          <path d="M1 1h2v1h2v1h2v1h2v1h2v1h2v1h2v2h-2v1h-2v1H9v1H7v1H5v1H3v1H1v-3h1V9h6V7H2V4H1z" />
        </svg>
      </button>
    </form>
  );
}

export function Direct({ friend }: { friend: Link }) {
  const { profileId } = useHub(),
    { tr, lang } = useCopy(),
    w = useWords();
  const [thread, set] = useState<Thread | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const { items } = useAlerts();
  useViewed(
    items.filter(
      (a) => a.kind === "direct" && a.topic === friend.id && thread?.items.some((m) => m.id === a.source),
    ),
  );
  const [limit, extend] = useState(1);
  const pending = useRef<{ nonce: string; body: string } | null>(null);
  const epoch = useRef(0),
    writing = useRef(false);
  const call = useCallback(
    (op: string, data: Record<string, unknown> = {}) =>
      post("/api/crew", { op, profileId, other: friend.id, ...data }) as Promise<Thread>,
    [friend.id, profileId],
  );
  const problem = useCallback((err: unknown) => {
    const code = err instanceof Error ? err.message : "500";
    if (code === "403" || code === "401") set(null);
    fail(code);
  }, []);
  useEffect(() => {
    let active = true,
      fetching = false;
    const refresh = async () => {
      if (document.hidden || fetching || writing.current) return;
      fetching = true;
      const generation = epoch.current;
      try {
        const response = await call("direct", { pages: limit });
        if (active && generation === epoch.current) {
          set(response);
          fail((previous) => (["400", "429"].includes(previous) ? previous : ""));
        }
      } catch (e) {
        if (active && generation === epoch.current) problem(e);
      } finally {
        fetching = false;
      }
    };
    void refresh();
    const timer = setInterval(refresh, 3500);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [call, problem, limit]);
  async function act(op: string, fields: Record<string, unknown>) {
    if (writing.current) return false;
    epoch.current++;
    writing.current = true;
    wait(true);
    fail("");
    try {
      set(await call(op, { ...fields, pages: limit }));
      return true;
    } catch (e) {
      problem(e);
      return false;
    } finally {
      writing.current = false;
      wait(false);
    }
  }
  async function send(body: string) {
    if (pending.current?.body !== body) pending.current = { body, nonce: crypto.randomUUID() };
    const ok = await act("sendDirect", pending.current);
    if (ok) pending.current = null;
    return ok;
  }
  return (
    <div className="gb-stack">
      <div className="gb-peer">
        {friend.look && <Sprite look={friend.look} size={60} pose="wave" />}
        <div>
          <strong>{friend.alias}</strong>
          <small>{w("privateNote")}</small>
        </div>
      </div>
      {error && (
        <p role="alert">
          {error === "403"
            ? w("forbidden")
            : error === "429"
              ? w("rate")
              : error === "400"
                ? w("invalid")
                : tr("failed")}
        </p>
      )}
      {!thread ? (
        !error && <p>{tr("loading")}</p>
      ) : (
        <>
          <Stream last={thread.items.at(-1)?.id}>
            {thread.more && (
              <button className="gb-btn" disabled={busy} onClick={() => extend((n) => n + 1)}>
                {w("older")}
              </button>
            )}
            {!thread.items.length && <p className="gb-zero">{w("startChat")}</p>}
            {thread.items.map((line) => {
              const mine = line.author === profileId;
              return (
                <article className="gb-bubble" data-mine={mine} key={line.id}>
                  <p>{line.body}</p>
                  <div className="gb-bubble-foot">
                    <time>
                      {new Date(line.created).toLocaleString(lang, {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={w(mine ? "delete" : "report")}
                      onClick={() => {
                        if (confirm(w(mine ? "confirmMessage" : "report")))
                          void act(mine ? "deleteDirect" : "reportDirect", { post: line.id });
                      }}
                    >
                      ···
                    </button>
                  </div>
                </article>
              );
            })}
          </Stream>
          <Composer busy={busy} send={send} personal />
          <small>{w("directWarning")}</small>
        </>
      )}
    </div>
  );
}
