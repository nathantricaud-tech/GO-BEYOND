import { pool } from "@/db";
import type { workoutLogs } from "@/db/schema";
import { getDailyQuest } from "../daily-quest";
import { translateExercise } from "../exercise-i18n";
import { activeMs, type Timer } from "./time";
import { activitySql } from "./wrapped-db";

// Before 3.2.1 the quest button wrote an ordinary workout entry. Only apply
// this fallback to unlinked rows. The very same exercise inside a real session counts.
function isQuest(profileId: number, day: string, name: string) {
  const quest = getDailyQuest(profileId, day);
  return name === quest.name || name === translateExercise(quest, "fr").name;
}

type Row = typeof workoutLogs.$inferSelect & {
  sessionId: string | null;
  started: Date;
  paused: Date | null;
  ended: Date | null;
  rest_ms: string;
};

// Read the complete day in one snapshot. The recent-logs page limit would
// silently discard calories, and summing per-exercise minutes loses the timer.
export async function workoutDay(profileId: number, day: string) {
  const { rows } = await pool.query<Row>(
    `WITH activity AS (${activitySql})
     SELECT id,profile_id AS "profileId",exercise_name AS "exerciseName",category,duration,
       calories_burned AS "caloriesBurned",sets,reps,weight_used,notes,log_date::text AS "logDate",
       created_at AS "createdAt",session_id AS "sessionId",started,paused,ended,rest_ms
     FROM activity WHERE activity_day=$2::date ORDER BY created_at DESC,id DESC`,
    [profileId, day],
  );
  const seen = new Set<string>();
  let completedMs = 0;
  let live: Timer | null = null;
  let energy: number | null = rows.length ? null : 0;
  const logs = [];
  for (const { started, paused, ended, rest_ms, ...log } of rows) {
    if (log.sessionId && !seen.has(log.sessionId)) {
      seen.add(log.sessionId);
      const timer = { started, paused, ended, rest_ms };
      // Each saved session displays whole seconds. Add the same values the user sees.
      if (ended) completedMs += Math.floor(activeMs(timer) / 1000) * 1000;
      else live = timer;
    }
    if (log.caloriesBurned != null) energy = (energy ?? 0) + log.caloriesBurned;
    logs.push({ ...log, quest: !log.sessionId && isQuest(profileId, day, log.exerciseName) });
  }
  return { logs, completedMs, live, energy };
}

export async function workoutDates(profileId: number, start: string, end: string) {
  const { rows } = await pool.query<{ day: string; legacy: string | null }>(
    `WITH activity AS (${activitySql})
     SELECT DISTINCT activity_day::text AS day,
       CASE WHEN session_id IS NULL THEN exercise_name END AS legacy
     FROM activity WHERE activity_day BETWEEN $2::date AND $3::date
       AND (ended IS NOT NULL OR session_id IS NULL)`,
    [profileId, start, end],
  );
  const dates = new Set<string>();
  for (const { day, legacy } of rows) {
    if (legacy === null || !isQuest(profileId, day, legacy)) dates.add(day);
  }
  return dates;
}
