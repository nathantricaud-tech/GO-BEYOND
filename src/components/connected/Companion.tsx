"use client";
import { useEffect, useState } from "react";
import { useCopy, useHub } from "./Hub";
import { activeMs, clock } from "@/lib/connected/time";
import { say } from "@/lib/connected/copy";
import Sprite from "./Sprite";
import { SessionShare } from "./Sharing";

export function trainingPose(elapsed: number) {
  const phase = Math.max(0, elapsed) % 18000;
  return phase < 7000 ? "run" : phase < 14000 ? "curl" : "breathe";
}
export default function Companion({ plan, hidden }: { plan?: string; hidden?: boolean }) {
  const { session, state, send, ready, busy, error } = useHub(),
    { tr, lang } = useCopy();
  const [tick, set] = useState(() => Date.now()),
    [done, celebrate] = useState(false);
  useEffect(() => {
    if (!session || session.paused || hidden) return;
    const id = setInterval(() => {
      if (!document.hidden) set(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [session, hidden]);
  const paused = session?.paused;
  const elapsed = session ? activeMs(session, tick) : 0;
  const pose = session ? (paused ? "breathe" : trainingPose(elapsed)) : done ? "joy" : "wave";
  const [finished, remember] = useState<string | null>(null);
  const [compact, shrink] = useState(false);
  const expanded = !!(session || done) && !compact && state.motion !== "off";
  async function act(op: string) {
    if (await send(op, { sessionId: session?.id ?? null, plan: plan ?? "" })) {
      if (op === "start" || op === "finish") shrink(false);
      remember(op === "finish" && session?.count ? session.id : null);
      celebrate(op === "finish");
      set(Date.now());
    }
  }
  return (
    <section className="gb-panel gb-session gb-stack" aria-hidden={hidden}>
      {(session || done) && state.motion !== "off" && (
        <div className="gb-row">
          <strong className="gb-move">
            {pose === "joy"
              ? state.name || state.robot
              : pose === "wave"
                ? state.robot
                : paused
                  ? tr("rest")
                  : tr(pose)}
          </strong>
          <button className="gb-btn" aria-expanded={expanded} onClick={() => shrink(!compact)}>
            {tr(compact ? "wide" : "compact")}
          </button>
        </div>
      )}
      {expanded && (
        <div className="gb-stage gb-gym">
          <Sprite mode="gym" look={state} pose={pose} still={hidden} />
        </div>
      )}
      <div className="gb-row gb-time">
        {state.motion !== "off" && !expanded && (
          <Sprite still={hidden} look={state} pose={pose} size={compact ? 60 : 74} />
        )}
        <div className="gb-stack">
          <strong aria-live="off">{session ? clock(elapsed) : done ? tr("done") : tr("companion")}</strong>
          {session && (
            <small>
              {tr("log")} · {session.count}
            </small>
          )}
          {session?.plan && <small>{session.plan}</small>}
          <p>{say(state.robot, lang, paused ? 3 : session ? 2 : done ? 4 : 1)}</p>
        </div>
      </div>
      {finished && !session && <SessionShare sessionId={finished} />}
      {error && <p role="alert">{tr(error)}</p>}
      <div className="gb-row">
        {session ? (
          <>
            <button className="gb-btn" disabled={busy} onClick={() => act(paused ? "resume" : "pause")}>
              {tr(paused ? "resume" : "pause")}
            </button>
            <button className="gb-action" disabled={busy} onClick={() => act("finish")}>
              {tr("finish")}
            </button>
          </>
        ) : (
          <>
            <button
              className="gb-btn gb-sport-arcade"
              onClick={() => window.dispatchEvent(new Event("gb-arcade"))}
            >
              {tr("arcade")}
            </button>
            <button className="gb-action" disabled={!ready || busy} onClick={() => act("start")}>
              {tr("start")}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
