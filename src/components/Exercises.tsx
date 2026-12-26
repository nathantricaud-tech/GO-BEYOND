"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ui } from "@/lib/ui-copy";
import { useCopy } from "./connected/Hub";
import Companion from "./connected/Companion";
import { exercises as catalog, workoutPrograms, type Exercise } from "@/lib/exercises-db";
import ProgramIcon from "./ProgramIcon";
import ExerciseAnimation from "./ExerciseAnimation";
import ExerciseLog from "./ExerciseLog";
import { referenceMass } from "@/lib/exercise-calc";
import {
  localReps,
  translateExercise,
  translateDifficulty,
  translateEquipment,
  translateCategory,
} from "@/lib/exercise-i18n";
import { translateProgram } from "@/lib/program-i18n";

interface Props {
  userGoal: string;
  profileId: number;
  age: number;
  weight: number;
}
function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[-’']/g, " ");
}

export default function Exercises({ userGoal, profileId, age, weight }: Props) {
  const { tr, lang } = useCopy();
  const exercises = useMemo(() => catalog.map((e) => translateExercise(e, lang)), [lang]);
  const programs = useMemo(() => workoutPrograms.map((p) => translateProgram(p, lang)), [lang]);
  const [tab, setTab] = useState<"exercises" | "programs">("exercises");
  const [query, search] = useState(""),
    [category, filter] = useState("all"),
    [muscle, group] = useState("all");
  const [location, locate] = useState("all"),
    [time, timeLimit] = useState("all"),
    [scope, show] = useState("all");
  const [selected, select] = useState<Exercise | null>(null);
  const [planId, setPlan] = useState("");
  const [day, setDay] = useState(0);
  const program = programs.find((p) => p.id === planId);
  const [favorites, toggle] = useState<Set<string>>(() => {
    try {
      return new Set<string>(JSON.parse(localStorage.getItem("gb-favorite-programs") || "[]"));
    } catch {
      return new Set<string>();
    }
  });
  const [logged, remember] = useState<string[]>([]);
  const listTop = useRef<HTMLDivElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/workout-log?profileId=${profileId}&date=${today}`, { signal: abort.signal })
      .then((r) => r.json())
      .then((data) => {
        if (!Array.isArray(data.logs) || abort.signal.aborted) return;
        const names = new Set(data.logs.map((row: { exerciseName: string }) => row.exerciseName));
        const ids = catalog
          .filter((ex) => names.has(ex.name) || names.has(translateExercise(ex, "fr").name))
          .map((ex) => ex.id);
        remember((values) => Array.from(new Set([...values, ...ids])));
      })
      .catch(() => {});
    return () => abort.abort();
  }, [profileId, today]);
  function favorite(id: string) {
    const value = new Set(favorites);
    if (value.has(id)) value.delete(id);
    else value.add(id);
    toggle(value);
    try {
      localStorage.setItem("gb-favorite-programs", JSON.stringify([...value]));
    } catch {}
  }
  function changePlan(id: string) {
    setDay(0);
    setPlan(id);
    listTop.current?.scrollIntoView({ block: "start" });
  }
  const muscleGroups = [...new Set(exercises.map((e) => e.muscleGroup))];
  const q = normalize(query.trim());
  const filtered = exercises.filter(
    (e, i) =>
      (category === "all" || category === e.category) &&
      (!muscleGroups.includes(muscle) || e.muscleGroup === muscle) &&
      (!q ||
        (
          " " +
          normalize(
            [
              e.name,
              e.muscleGroup,
              ...e.muscles,
              translateEquipment(e.equipment, lang),
              catalog[i].name,
            ].join(" "),
          )
        ).includes(" " + q)),
  );
  const plans = programs
    .filter((p) => {
      const mins = p.sessionMinutes ?? 30;
      return (
        (scope === "all" ||
          (scope === "stars" ? favorites.has(p.id) : p.goal === userGoal || userGoal === "maintain")) &&
        (location === "all" || (p.location ?? "gym") === location) &&
        (time === "all" || (time === "long" ? mins > 45 : mins <= Number(time)))
      );
    })
    .sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
  const activeDay = program?.schedule[day];
  function exerciseRow(ex: Exercise, rest?: string) {
    const done = logged.includes(ex.id);
    return (
      <button key={ex.id} className="gb-entry card-hover" data-done={done} onClick={() => select(ex)}>
        <ExerciseAnimation id={ex.id} />
        <span className="gb-entry-text">
          <b>{ex.name}</b>
          {rest ? (
            <small>
              {ex.defaultSets} × {localReps(ex.defaultReps, lang)} · {ui(lang, "Exercises.rest")}{" "}
              {localReps(rest, lang)}
            </small>
          ) : (
            <small>
              {ex.muscleGroup} · {translateEquipment(ex.equipment, lang)}
            </small>
          )}
        </span>
        <span className="gb-entry-mark" aria-label={ui(lang, done ? "Exercises.done" : "Exercises.view")}>
          {done ? "✓" : "›"}
        </span>
      </button>
    );
  }
  return (
    <div className="gb-training">
      {selected && (
        <ExerciseLog
          ex={selected}
          plan={tab === "programs" ? program?.name : undefined}
          adult={age >= 19 && age <= 59}
          mass={referenceMass(age, weight)}
          close={() => select(null)}
          logged={() => {
            remember((ids) => [...ids, selected.id]);
            select(null);
          }}
        />
      )}
      <Companion plan={tab === "programs" ? program?.name : undefined} hidden={!!selected} />
      <div ref={listTop} className="gb-tabs gb-training-tabs">
        {(["exercises", "programs"] as const).map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t);
              if (tab === t && t === "programs") changePlan("");
            }}
          >
            {ui(lang, t === "exercises" ? "Exercises.exercises_alt" : "Exercises.programs_alt")}
          </button>
        ))}
      </div>
      {tab === "exercises" ? (
        <>
          <div className="gb-tools">
            <div className="gb-search">
              <input
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => search(e.target.value)}
                aria-label={ui(lang, "Exercises.search_exercises_or_muscles")}
                placeholder={ui(lang, "Exercises.search_exercises_or_muscles")}
              />
              {query && (
                <button aria-label={tr("clearSearch")} onClick={() => search("")}>
                  ×
                </button>
              )}
            </div>
            <select aria-label={tr("categories")} value={category} onChange={(e) => filter(e.target.value)}>
              <option value="all">{tr("categories")}</option>
              {[...new Set(exercises.map((e) => e.category))].map((k) => (
                <option key={k} value={k}>
                  {translateCategory(k, lang)}
                </option>
              ))}
            </select>
            <select
              aria-label={ui(lang, "Exercises.all_muscles")}
              value={muscleGroups.includes(muscle) ? muscle : "all"}
              onChange={(e) => group(e.target.value)}
            >
              <option value="all">{tr("muscleGroups")}</option>
              {muscleGroups.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          {(category !== "all" || muscle !== "all" || query) && (
            <div className="gb-results">
              <span aria-live="polite">
                {filtered.length} / {exercises.length}
              </span>
              <button
                onClick={() => {
                  filter("all");
                  group("all");
                  search("");
                }}
              >
                {tr("resetFilters")}
              </button>
            </div>
          )}
          <div className="gb-list">{filtered.map((ex) => exerciseRow(ex))}</div>
          {!filtered.length && <p>{ui(lang, "Exercises.no_exercises_match_filters")}</p>}
        </>
      ) : program && activeDay ? (
        <>
          <div className="gb-plan-heading">
            <button onClick={() => changePlan("")}>‹ {tr("programBack")}</button>
            <button
              className="gb-star"
              aria-label={ui(lang, "Exercises.favorites")}
              aria-pressed={favorites.has(program.id)}
              onClick={() => favorite(program.id)}
            >
              {favorites.has(program.id) ? "★" : "☆"}
            </button>
          </div>
          <div className="gb-plan-summary">
            <h2>{program.name}</h2>
            <small>
              {program.daysPerWeek}×/{ui(lang, "Exercises.week")} · {program.duration} ·{" "}
              {translateDifficulty(program.difficulty, lang)}
            </small>
            <p>{program.description}</p>
          </div>
          <div className="gb-days">
            {program.schedule.map((session, index) => (
              <button key={index} aria-pressed={day === index} onClick={() => setDay(index)}>
                {session.day}
              </button>
            ))}
          </div>
          <h3>{activeDay.name}</h3>
          <div className="gb-list">
            {activeDay.exercises.map((entry) => {
              const ex = exercises.find((e) => e.id === entry.exerciseId);
              return ex
                ? exerciseRow({ ...ex, defaultSets: entry.sets, defaultReps: entry.reps }, entry.rest)
                : null;
            })}
          </div>
          <p>{tr("adaptPlan")}</p>
        </>
      ) : (
        <>
          <div className="gb-tools">
            <select
              className="gb-scope"
              aria-label={ui(lang, "Exercises.all_programs")}
              value={scope}
              onChange={(e) => show(e.target.value)}
            >
              <option value="all">{ui(lang, "Exercises.all_programs")}</option>
              <option value="stars">★ {ui(lang, "Exercises.favorites")}</option>
              <option value="recommended">{ui(lang, "Exercises.recommended_for_you")}</option>
            </select>
            <select aria-label={tr("location")} value={location} onChange={(e) => locate(e.target.value)}>
              <option value="all">{tr("location")}</option>
              <option value="home">{ui(lang, "Exercises.home")}</option>
              <option value="gym">{ui(lang, "Exercises.gym")}</option>
            </select>
            <select
              aria-label={ui(lang, "Exercises.any_time")}
              value={time}
              onChange={(e) => timeLimit(e.target.value)}
            >
              <option value="all">{ui(lang, "Exercises.any_time")}</option>
              {[15, 30, 45].map((n) => (
                <option key={n} value={n}>
                  ≤ {n} min
                </option>
              ))}
              <option value="long">&gt; 45 min</option>
            </select>
          </div>
          {!plans.length && (
            <div className="gb-results">
              <span>{tr("noPlans")}</span>
              <button
                onClick={() => {
                  show("all");
                  locate("all");
                  timeLimit("all");
                }}
              >
                {tr("resetFilters")}
              </button>
            </div>
          )}
          <div className="gb-list">
            {plans.map((p) => (
              <div key={p.id} className="gb-entry gb-program">
                <button onClick={() => changePlan(p.id)}>
                  <ProgramIcon id={p.id} />
                  <span className="gb-entry-text">
                    <b>{p.name}</b>
                    <small>
                      {p.daysPerWeek}×/{ui(lang, "Exercises.week")} ·{" "}
                      {p.sessionMinutes ? `~${p.sessionMinutes} min · ` : ""}
                      {translateDifficulty(p.difficulty, lang)}
                    </small>
                  </span>
                </button>
                <button
                  className="gb-star"
                  aria-label={ui(lang, "Exercises.favorites") + " · " + p.name}
                  aria-pressed={favorites.has(p.id)}
                  onClick={() => favorite(p.id)}
                >
                  {favorites.has(p.id) ? "★" : "☆"}
                </button>
              </div>
            ))}
          </div>
          <p>{tr("adaptPlan")}</p>
        </>
      )}
    </div>
  );
}
