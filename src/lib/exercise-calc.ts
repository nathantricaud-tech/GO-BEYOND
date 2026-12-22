import type { Exercise } from "./exercises-db";

export type ExerciseLogMode = "time" | "reps";

export interface ExerciseDefaults {
  mode: ExerciseLogMode;
  // time mode
  defaultDurationMin?: number;
  // reps mode
  defaultSets: number;
  defaultRepsPerSet: number;
  repsLabel: string; // e.g. "each leg", "total" — kept for display
}

const TEMPO_SEC_PER_REP: Record<string, number> = {
  strength: 4.0, // weighted compound/isolation lifts — controlled tempo
  calisthenics: 3.0, // bodyweight — a bit quicker
  hiit: 2.0, // explosive/plyometric reps (jump squats, etc.)
};
const DEFAULT_TEMPO_SEC_PER_REP = 3.0;
// 2024 Adult Compendium. Each ID uses a published activity or the nearest group proxy.
// The final value in a row is an explicit assumption about the activity, not a sensor result.
const refs: [string, number, string][] = [
  ["02022", 3.8, "c1 c4 c5 b1 b5 l3 s3 a2"],
  ["02054", 3.5, "c2 c3 b2 b3 l4 l6 l7 s1 s2 a1 a3"],
  ["02052", 5, "l2 l5"],
  ["02056", 3, "l1 l8 l9 l10 co3 co4 co7"],
  ["02024", 2.8, "b4 co1 co2 co6"],
  ["02210", 7, "co5 h1 h2 h3 h4 h5"],
  ["12020", 7.5, "ca1"],
  ["01020", 6.8, "ca2"],
  ["15552", 8.3, "ca3"],
  ["18240", 5.8, "ca4"],
  ["02071", 5, "ca5"],
  ["17200", 4.8, "ca6"],
  ["02065", 9.3, "ca7"],
  ["02005", 4.8, "ca8"],
  ["02185", 2.7, "f1"],
  ["02101", 2.3, "f2 f3"],
];
export const activities = new Map(
  refs.flatMap(([code, met, ids]) => ids.split(" ").map((id) => [id, { met, code }] as const)),
);
export function referenceMass(age: number, kg: number) {
  return age >= 19 && age <= 59 && Number.isFinite(kg) && kg > 0 ? kg : 70;
}
/** Parses "30-60 sec hold" / "20-40 min" / "15-20 min" style strings into minutes. */
function parseTimeRangeToMinutes(text: string): number {
  const secMatch = text.match(/(\d+)\s*-\s*(\d+)\s*sec/i) || text.match(/(\d+)\s*sec/i);
  if (secMatch) {
    const lo = parseInt(secMatch[1], 10);
    const hi = secMatch[2] ? parseInt(secMatch[2], 10) : lo;
    return (lo + hi) / 2 / 60;
  }
  const minMatch = text.match(/(\d+)\s*-\s*(\d+)\s*min/i) || text.match(/(\d+)\s*min/i);
  if (minMatch) {
    const lo = parseInt(minMatch[1], 10);
    const hi = minMatch[2] ? parseInt(minMatch[2], 10) : lo;
    return (lo + hi) / 2;
  }
  return 10; // fallback
}

/** Parses "12-15" / "8-12" / "12 each leg" / "20 total (10 each side)" into a per-set rep count. */
function parseRepsToCount(text: string): { count: number; label: string } {
  const rangeMatch = text.match(/(\d+)\s*-\s*(\d+)/);
  if (rangeMatch) {
    const lo = parseInt(rangeMatch[1], 10);
    const hi = parseInt(rangeMatch[2], 10);
    return { count: Math.round((lo + hi) / 2), label: text.replace(/^\d+\s*-\s*\d+\s*/, "").trim() };
  }
  const singleMatch = text.match(/(\d+)/);
  if (singleMatch) {
    const count = parseInt(singleMatch[1], 10);
    return { count, label: text.replace(/^\d+\s*/, "").trim() };
  }
  return { count: 10, label: "" };
}

export function isTimeBased(ex: Exercise): boolean {
  return /sec|min|\d+s\b/i.test(ex.defaultReps) || ex.category === "cardio";
}

export function getExerciseDefaults(ex: Exercise): ExerciseDefaults {
  if (isTimeBased(ex)) {
    return {
      mode: "time",
      defaultDurationMin: Math.max(
        0.1,
        Math.round(parseTimeRangeToMinutes(ex.defaultReps) * ex.defaultSets * 10) / 10,
      ),
      defaultSets: ex.defaultSets,
      defaultRepsPerSet: 0,
      repsLabel: "",
    };
  }
  const { count, label } = parseRepsToCount(ex.defaultReps);
  return {
    mode: "reps",
    defaultSets: ex.defaultSets,
    defaultRepsPerSet: count,
    repsLabel: label,
  };
}

export interface ExerciseSessionResult {
  durationMin: number;
  caloriesBurned: number;
}

/** Only active repetitions count. Pauses between sets are excluded. */
export function estimateFromReps(
  ex: Exercise,
  sets: number,
  repsPerSet: number,
  kg = 70,
): ExerciseSessionResult {
  const sides = /each|chaque/i.test(ex.defaultReps) && !/total/i.test(ex.defaultReps) ? 2 : 1;
  return estimateFromDuration(
    ex,
    (sets * repsPerSet * sides * (TEMPO_SEC_PER_REP[ex.category] ?? DEFAULT_TEMPO_SEC_PER_REP)) / 60,
    kg,
  );
}
export function estimateFromDuration(ex: Exercise, minutes: number, kg = 70): ExerciseSessionResult {
  const activity = activities.get(ex.id);
  if (!activity) throw Error("Unknown activity");
  const durationMin = Math.max(0.1, Math.round(minutes * 10) / 10);
  return { durationMin, caloriesBurned: Math.round((activity.met * kg * durationMin) / 60) };
}
/** One-call helper using the exercise's own defaults (used for quick-log flows without a customization step). */
export function estimateDefaultSession(ex: Exercise, kg = 70): ExerciseSessionResult {
  const d = getExerciseDefaults(ex);
  if (d.mode === "time") return estimateFromDuration(ex, d.defaultDurationMin || 10, kg);
  return estimateFromReps(ex, d.defaultSets, d.defaultRepsPerSet, kg);
}
