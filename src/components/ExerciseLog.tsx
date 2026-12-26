"use client";
import { useEffect, useRef, useState } from "react";
import { useHub, useCopy } from "./connected/Hub";
import { ui } from "@/lib/ui-copy";
import type { Exercise } from "@/lib/exercises-db";
import { translateEquipment, translateDifficulty, localReps } from "@/lib/exercise-i18n";
import { activities, getExerciseDefaults, estimateFromReps, estimateFromDuration } from "@/lib/exercise-calc";
import ExerciseAnimation from "./ExerciseAnimation";

function Counter({
  label,
  kind,
  raw,
  set,
}: {
  label: string;
  kind: "sets" | "reps" | "minutes";
  raw: string;
  set: (value: string) => void;
}) {
  const { tr } = useCopy();
  const timed = kind === "minutes";
  const delta = (sign: number) => {
    const current = Number(raw.replace(",", "."));
    const step = timed && (current < 2 || (current === 2 && sign < 0)) ? 0.1 : 1;
    const value = (Number.isFinite(current) ? current : 0) + step * sign;
    set(String(Math.min(timed ? 1440 : 9999, Math.max(timed ? 0.1 : 1, Math.round(value * 10) / 10))));
  };
  return (
    <div className="gb-counter">
      <label htmlFor={"gb-count-" + kind}>{label}</label>
      <div>
        <button
          type="button"
          aria-label={tr(kind === "sets" ? "lessSet" : timed ? "lessTime" : "lessRep")}
          onClick={() => delta(-1)}
        >
          −
        </button>
        <input
          id={"gb-count-" + kind}
          inputMode={timed ? "decimal" : "numeric"}
          autoComplete="off"
          value={raw}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const val = e.currentTarget.value;
            if ((timed ? /^\d{0,4}([.,]\d?)?$/ : /^\d{0,4}$/).test(val)) set(val);
          }}
        />
        <button
          type="button"
          aria-label={tr(kind === "sets" ? "addSet" : timed ? "addTime" : "addRep")}
          onClick={() => delta(1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

export default function ExerciseLog({
  ex,
  plan,
  mass,
  adult,
  close,
  logged,
}: {
  ex: Exercise;
  plan?: string;
  mass: number;
  adult: boolean;
  close: () => void;
  logged: () => void;
}) {
  const { tr, lang } = useCopy(),
    hub = useHub();
  const dialog = useRef<HTMLDialogElement>(null);
  const defaults = getExerciseDefaults(ex),
    timed = defaults.mode === "time";
  const [sets, setSets] = useState(String(defaults.defaultSets)),
    [reps, setReps] = useState(String(defaults.defaultRepsPerSet)),
    [minutes, setMinutes] = useState(String(defaults.defaultDurationMin ?? 1)),
    [paused, pause] = useState(false);
  const [saving, save] = useState(false);
  const time = Number(minutes.replace(",", "."));
  const valid = timed ? time >= 0.1 && time <= 1440 : Number(sets) > 0 && Number(reps) > 0;
  const estimate = timed
    ? estimateFromDuration(ex, time || 0, mass)
    : estimateFromReps(ex, Number(sets), Number(reps), mass);
  const activity = activities.get(ex.id);
  const side = localReps(defaults.repsLabel, lang);
  const disabled = !valid || estimate.durationMin > 1440;
  useEffect(() => {
    const el = dialog.current!;
    const old = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled || saving || hub.busy || !hub.ready || !hub.session || hub.session.paused) return;
    save(true);
    const ok = await hub.send("log", {
      sessionId: hub.session.id,
      exercise: ex.id,
      lang,
      mode: defaults.mode,
      duration: timed ? estimate.durationMin : undefined,
      sets: timed ? null : Number(sets),
      reps: timed ? estimate.durationMin + " min" : String(Number(reps)),
    });
    save(false);
    if (ok) {
      window.dispatchEvent(new Event("gb-rank-sync"));
      logged();
    }
  }
  return (
    <dialog
      ref={dialog}
      className="gb-exercise"
      aria-labelledby="gb-exercise-name"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current && !saving) close();
      }}
    >
      <div className="gb-log-inner">
        <div className="gb-log-title">
          <h2 id="gb-exercise-name">{ex.name}</h2>
          <button
            type="button"
            className="gb-close"
            aria-label={tr("close")}
            onClick={close}
            disabled={saving}
          >
            ×
          </button>
        </div>
        <form className="gb-log-form" onSubmit={submit}>
          <div className="gb-counters">
            {timed ? (
              <Counter label={tr("workingMinutes")} raw={minutes} set={setMinutes} kind="minutes" />
            ) : (
              <>
                <Counter label={ui(lang, "Exercises.sets")} raw={sets} set={setSets} kind="sets" />
                <Counter label={ui(lang, "Exercises.reps_set")} raw={reps} set={setReps} kind="reps" />
              </>
            )}
          </div>
          {side && (
            <small>
              {ui(lang, "Exercises.reps_set")} · {side}
            </small>
          )}
          {disabled && <small role="alert">{tr("checkEntry")}</small>}
          {!hub.session ? (
            <>
              <small>{tr("startLog")}</small>
              <button
                type="button"
                className="gb-action"
                disabled={!hub.ready || hub.busy || saving}
                onClick={() => hub.send("start", { plan: plan ?? "" })}
              >
                {tr("start")}
              </button>
            </>
          ) : hub.session.paused ? (
            <div className="gb-row">
              <p>{tr("restLog")}</p>
              <button
                type="button"
                className="gb-btn"
                disabled={hub.busy}
                onClick={() => hub.send("resume", { sessionId: hub.session?.id })}
              >
                {tr("resume")}
              </button>
            </div>
          ) : (
            <button className="gb-action" disabled={!hub.ready || hub.busy || saving || disabled}>
              {saving ? tr("savingEntry") : ui(lang, "Exercises.log_this_exercise")}
            </button>
          )}
          {hub.error && <p role="alert">{tr(hub.error)}</p>}
        </form>
        <section className="gb-guide">
          <h3>{ui(lang, "Exercises.how_to_perform")}</h3>
          <div className="gb-demo-row">
            <button
              type="button"
              className="gb-demonstration"
              aria-label={tr(paused ? "playDemo" : "pauseDemo")}
              onClick={() => pause(!paused)}
              disabled={hub.state.motion !== "on"}
            >
              <ExerciseAnimation id={ex.id} size={116} paused={paused} guide />
              <span aria-hidden>{paused ? "▶" : "II"}</span>
            </button>
            <div>
              <b>{ex.muscleGroup}</b>
              <p>{translateEquipment(ex.equipment, lang)}</p>
              <p>{translateDifficulty(ex.difficulty, lang)}</p>
            </div>
          </div>
          <ol>
            {ex.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <details>
            <summary>{ui(lang, "Exercises.tips")}</summary>
            <p>{ex.description}</p>
            <ul>
              {ex.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            <p>
              <b>{ui(lang, "Exercises.muscles_worked")}</b> · {ex.muscles.join(", ")}
            </p>
          </details>
          <details>
            <summary>{tr("estimateMethod")}</summary>
            {!disabled && <b>≈ {estimate.caloriesBurned} kcal</b>}
            {!timed && <p>{tr("repEstimate")}</p>}
            <p>{tr(adult ? "adultMet" : "referenceMet")}</p>
            <small>
              Compendium 2024 · {activity?.code} · {activity?.met} MET
            </small>
          </details>
        </section>
      </div>
    </dialog>
  );
}
