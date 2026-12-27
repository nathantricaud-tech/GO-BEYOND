import { isDeepStrictEqual } from "node:util";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import type { PoolClient } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { action, integer, limited, requireThat, uuid } from "@/lib/connected/db";
import {
  initial,
  award,
  look,
  robots,
  validGear,
  type Companion,
  type Look,
  statLines,
  type Recap,
  type Robot,
  type Snapshot,
} from "@/lib/connected/model";
import { previousMonth, type MonthlyResult } from "@/lib/connected/monthly";
import { activitySql, loggedSession } from "@/lib/connected/wrapped-db";
import { totals } from "@/lib/connected/rank";
import { getDailyQuest } from "@/lib/daily-quest";
import {
  estimateFromDuration,
  estimateFromReps,
  getExerciseDefaults,
  isTimeBased,
  referenceMass,
} from "@/lib/exercise-calc";
import { exercises } from "@/lib/exercises-db";
import { translateExercise } from "@/lib/exercise-i18n";

async function recap(db: PoolClient, id: number, period: unknown) {
  requireThat(typeof period === "string" && /^20\d\d(-(0[1-9]|1[0-2]))?$/.test(period));
  const start = new Date(period + "-01" + (period.length === 4 ? "-01" : "") + "T00:00:00Z");
  requireThat(start.getTime() <= Date.now());
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + (period.length === 4 ? 12 : 1));
  const annual = period.length === 4;
  const cutoff = new Date(Math.min(Date.now(), end.getTime() - 1));
  const block = (day: Date) => (annual ? day.getUTCMonth() : Math.floor((day.getUTCDate() - 1) / 7));
  const logs = await db.query<{ day: string; name: string; kcal: string | null }>(
    `WITH activity AS (${activitySql})
     SELECT activity_day::text AS day,exercise_name AS name,sum(calories_burned) AS kcal
     FROM activity WHERE activity_day BETWEEN $2::date AND $3::date
     GROUP BY activity_day,exercise_name`,
    [id, start.toISOString().slice(0, 10), cutoff.toISOString().slice(0, 10)],
  );
  const sessions = await db.query(
    `SELECT count(*)::int AS total FROM gb_sessions s
     WHERE s.profile_id=$1 AND ended >= $2 AND ended < $3 AND ${loggedSession}`,
    [id, start, end],
  );
  const ids = new Map<string, string>();
  for (const ex of exercises)
    for (const lang of ["en", "fr"] as const) ids.set(translateExercise(ex, lang).name, ex.id);
  const days = new Map<string, Set<string>>(),
    blocks = new Set<number>();
  let total = 0,
    known = false;
  for (const { day, name, kcal } of logs.rows) {
    blocks.add(block(new Date(day + "T00:00:00Z")));
    if (kcal !== null) {
      known = true;
      total += Number(kcal);
    }
    const key = ids.get(name);
    if (!key) continue;
    if (!days.has(key)) days.set(key, new Set());
    days.get(key)!.add(day);
  }
  const sorted = [...days].sort((a, b) => b[1].size - a[1].size);
  const result: Recap = {
    sessions: sessions.rows[0].total,
    energy: known ? total : null,
    blocks: blocks.size,
    elapsed: block(cutoff) + 1,
    favorite: sorted.length && sorted[0][1].size !== sorted[1]?.[1].size ? sorted[0][0] : null,
  };
  return result;
}

// Called under the same per-profile transaction lock as session changes.
// Reserve the display briefly so two tabs cannot both present it. A failed
// download or closed tab does not permanently consume the monthly recap.
async function monthly(db: PoolClient, id: number, zone: unknown): Promise<MonthlyResult> {
  const period = previousMonth(new Date(), zone);
  const marker = (
    await db.query(
      `SELECT id,kind,at > now()-interval '1 minute' AS pending
     FROM gb_events WHERE profile_id=$1 AND kind IN ('wrapped-open','wrapped-pending')
       AND detail=to_jsonb($2::text) ORDER BY id DESC LIMIT 1`,
      [id, period],
    )
  ).rows[0];
  if (marker?.kind === "wrapped-open") return null;
  if (marker?.pending) return { retry: true };
  const data = await recap(db, id, period);
  if (!data.blocks && !data.sessions) return null;
  if ((await db.query("SELECT 1 FROM gb_sessions WHERE profile_id=$1 AND ended IS NULL", [id])).rowCount)
    return { retry: true };
  const receipt = marker
    ? (
        await db.query("UPDATE gb_events SET at=now() WHERE profile_id=$1 AND id=$2 RETURNING id", [
          id,
          marker.id,
        ])
      ).rows[0].id
    : (
        await db.query(
          "INSERT INTO gb_events(profile_id,kind,detail) VALUES($1,'wrapped-pending',to_jsonb($2::text)) RETURNING id",
          [id, period],
        )
      ).rows[0].id;
  // Include the year in January's automatic presentation, with a single notification.
  const annual = period.endsWith("-12") ? await recap(db, id, period.slice(0, 4)) : undefined;
  return { period, receipt, recap: data, annual };
}

export async function POST(req: NextRequest) {
  return action(req, async (db, p, b) => {
    const id = p.id,
      op = b.op;
    if (op === "wrapped") return recap(db, id, b.period);
    if (op === "memories")
      return (
        await db.query(
          "SELECT id,kind,card,at FROM gb_memories WHERE profile_id=$1 AND id<$2 AND ($3::text IS NULL OR kind=$3) ORDER BY id DESC LIMIT 30",
          [id, integer(b.before ?? 2147483647), b.kind === "robot" || b.kind === "wrapped" ? b.kind : null],
        )
      ).rows;
    if (op === "history")
      return (
        await db.query(
          `SELECT s.*,count(w.id)::int AS count,sum(w.calories_burned)::int AS energy
           FROM gb_sessions s LEFT JOIN gb_receipts r ON r.session_id=s.id AND r.profile_id=s.profile_id
           LEFT JOIN workout_logs w ON w.id=r.log_id AND w.profile_id=s.profile_id
           WHERE s.profile_id=$1 AND ended IS NOT NULL GROUP BY s.id ORDER BY ended DESC LIMIT 20`,
          [id],
        )
      ).rows;
    await db.query("SELECT pg_advisory_xact_lock(71,$1)", [id]);
    if (op === "deleteCapture") {
      const result = await db.query(
        "DELETE FROM gb_memories WHERE id=$1 AND profile_id=$2 AND kind='robot' RETURNING id",
        [integer(b.memory), id],
      );
      requireThat(result.rowCount, 404);
      return { removed: result.rows[0].id };
    }
    if (op === "monthly") return monthly(db, id, b.zone);
    if (op === "wrappedOpened") {
      const result = await db.query(
        `UPDATE gb_events SET kind='wrapped-open',at=now()
         WHERE profile_id=$1 AND id=$2 AND kind IN ('wrapped-pending','wrapped-open')`,
        [id, integer(b.receipt)],
      );
      requireThat(result.rowCount, 404);
      return { ok: true };
    }
    const saved = await db.query<Snapshot>(
      "SELECT state,version FROM gb_companions WHERE profile_id=$1 FOR UPDATE",
      [id],
    );
    const state: Companion = saved.rows[0]?.state ?? initial(p.avatar);
    const previous = JSON.stringify(state);
    let version = saved.rows[0]?.version ?? 0;
    const snapshot = async () => {
      const { rows } = await db.query(
        `SELECT s.id,s.started,s.paused,s.plan,s.rest_ms,count(w.id)::int AS count
    FROM gb_sessions s LEFT JOIN gb_receipts r ON r.session_id=s.id AND r.profile_id=s.profile_id
    LEFT JOIN workout_logs w ON w.id=r.log_id AND w.profile_id=s.profile_id
    WHERE s.profile_id=$1 AND ended IS NULL GROUP BY s.id`,
        [id],
      );
      return { version, state, session: rows[0] ?? null };
    };
    const event = (kind: string, detail: unknown) =>
      db.query("INSERT INTO gb_events(profile_id,kind,detail) VALUES($1,$2,$3)", [
        id,
        kind,
        JSON.stringify(detail),
      ]);
    const oldLook = look(state),
      oldRank = state.rank;
    const mutation = op !== "sync";
    if (mutation) {
      const receipt = await db.query(
        "INSERT INTO gb_receipts(profile_id,request_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
        [id, uuid(b.requestId)],
      );
      if (!receipt.rowCount) return snapshot();
      if (op !== "game") requireThat(b.version === version, 409);
    }
    if (op === "sync") {
      const { rankIndex } = await totals(id, drizzle(db));
      state.rank = Math.max(state.rank, rankIndex);
      if (saved.rowCount) for (let rank = oldRank + 1; rank <= state.rank; rank++) await event("rank", rank);
    } else if (op === "save") {
      if (b.base)
        requireThat(
          isDeepStrictEqual(b.base, {
            robot: state.robot,
            name: state.name,
            motion: state.motion,
            gear: state.gear,
          }),
          409,
        );
      requireThat(robots.includes(b.robot as Robot) && validGear(b.gear, state.unlocked));
      requireThat(b.motion === "on" || b.motion === "reduced" || b.motion === "off");
      state.robot = b.robot as Robot;
      state.name = limited(b.name, 22, 0);
      state.confirmed = true;
      state.gear = b.gear as Look["gear"];
      state.motion = b.motion;
    } else if (op === "visit") {
      const place = limited(b.place);
      requireThat(
        ["studio", "recipes", "training", "progress", "memories", "arcade", "crew"].includes(place),
      );
      if (!state.visits.includes(place)) {
        state.visits.push(place);
        await event("visit", place);
      }
    } else if (op === "game") {
      requireThat(b.game === "circuit" || b.game === "dots" || b.game === "colors");
      await event("game", { game: b.game, ms: integer(b.ms, 3600000, 0) });
    } else if (op === "memory") {
      const kind = b.period ? "wrapped" : "robot";
      let card;
      if (b.period) {
        const result = await recap(db, id, b.period);
        const lines = statLines(result, b.metrics);
        requireThat(result.blocks > 0 || result.sessions > 0);
        // Never save values that changed between the visible preview and confirmation.
        requireThat(isDeepStrictEqual(lines, b.lines ?? []), 409);
        card = { look: look(state), period: b.period, lines };
      } else card = { look: look(state), lines: [] };
      await db.query("INSERT INTO gb_memories(profile_id,kind,card) VALUES ($1,$2,$3)", [id, kind, card]);
      await event("memory", kind);
    } else if (op === "start") {
      const active = (await snapshot()).session;
      requireThat(!active, 409);
      let plan = limited(b.plan ?? "", 500, 0);
      if (b.shared) {
        const invited = (
          await db.query(
            `SELECT p.body FROM gb_posts p JOIN gb_members m ON m.crew=p.crew AND m.member=$1
      JOIN gb_members host ON host.crew=m.crew AND host.member=p.author
      JOIN gb_attendance a ON a.post=p.id AND a.member=m.member AND a.response='yes'
      WHERE p.id=$2 AND p.kind='plan' AND NOT p.hidden AND p.created>=m.joined AND p.created>=host.joined FOR SHARE OF m,p,host`,
            [id, integer(b.shared)],
          )
        ).rows[0];
        requireThat(invited, 403);
        plan = invited.body
          .split(",")
          .map(
            (k: string) =>
              translateExercise(
                exercises.find((e) => e.id === k)!,
                b.lang === "fr" ? "fr" : "en",
              ).name,
          )
          .join(" · ");
      }
      await db.query("INSERT INTO gb_sessions(id,profile_id,plan,shared_post) VALUES($1,$2,$3,$4)", [
        randomUUID(),
        id,
        plan,
        b.shared || null,
      ]);
    } else if (op === "log" || op === "quest") {
      // Only a server-selected daily quest can have a receipt without a session.
      // Keep that receipt separate even when a timer happens to be running.
      let sessionId: string | null = null;
      let ex, sets: number | null, reps: string, estimate;
      const mass = referenceMass(p.age, p.weight);
      if (op === "quest") {
        const { day } = (await db.query("SELECT (now() AT TIME ZONE 'UTC')::date::text AS day")).rows[0];
        ex = getDailyQuest(id, day);
        requireThat(b.exercise === ex.id, 409);
        const done = await db.query(
          `SELECT 1 FROM workout_logs WHERE profile_id=$1 AND log_date=$2
           AND exercise_name IN ($3,$4) LIMIT 1`,
          [id, day, ex.name, translateExercise(ex, "fr").name],
        );
        if (done.rowCount) return snapshot();
        const defaults = getExerciseDefaults(ex);
        if (defaults.mode === "time") {
          sets = null;
          estimate = estimateFromDuration(ex, defaults.defaultDurationMin!, mass);
          reps = estimate.durationMin + " min";
        } else {
          sets = defaults.defaultSets;
          reps = String(defaults.defaultRepsPerSet);
          estimate = estimateFromReps(ex, sets, defaults.defaultRepsPerSet, mass);
        }
      } else {
        const current = (await snapshot()).session;
        requireThat(current && !current.paused && current.id === b.sessionId, 409);
        sessionId = current.id;
        ex = exercises.find((e) => e.id === b.exercise);
        requireThat(ex);
        if (b.mode === "reps") {
          sets = integer(b.sets, 9999);
          reps = limited(b.reps, 4);
          requireThat(!isTimeBased(ex) && /^[1-9]\d{0,3}$/.test(reps));
          estimate = estimateFromReps(ex, sets, Number(reps), mass);
          requireThat(estimate.durationMin <= 1440);
        } else {
          requireThat(b.mode === "time" && isTimeBased(ex) && b.sets == null);
          requireThat(typeof b.duration === "number" && b.duration >= 0.1 && b.duration <= 1440);
          sets = null;
          estimate = estimateFromDuration(ex, b.duration, mass);
          reps = estimate.durationMin + " min";
        }
      }
      const log = await db.query(
        `INSERT INTO workout_logs(profile_id,exercise_name,category,duration,calories_burned,sets,reps,log_date)
         VALUES($1,$2,$3,$4,$5,$6,$7,(now() AT TIME ZONE 'UTC')::date) RETURNING id`,
        [
          id,
          translateExercise(ex, b.lang === "fr" ? "fr" : "en").name,
          ex.category,
          Math.max(1, Math.round(estimate.durationMin)),
          estimate.caloriesBurned,
          sets,
          reps,
        ],
      );
      await db.query("UPDATE gb_receipts SET session_id=$1,log_id=$2 WHERE profile_id=$3 AND request_id=$4", [
        sessionId,
        log.rows[0].id,
        id,
        b.requestId,
      ]);
    } else if (op === "finish" || op === "pause" || op === "resume") {
      const current = (await snapshot()).session;
      requireThat(current && current.id === b.sessionId, 409);
      if (op === "pause") {
        requireThat(!current.paused, 409);
        await db.query("UPDATE gb_sessions SET paused=now() WHERE id=$1", [current.id]);
      } else {
        requireThat(op === "finish" || current.paused, 409);
        // Match the millisecond precision of the browser and the pg Date parser.
        await db.query(
          `UPDATE gb_sessions SET rest_ms=rest_ms+coalesce(extract(epoch FROM
             date_trunc('milliseconds',now())-date_trunc('milliseconds',paused))*1000,0)::bigint,
           paused=NULL,ended=CASE WHEN $2 THEN now() END WHERE id=$1`,
          [current.id, op === "finish"],
        );
        if (op === "finish") await event("finish", {});
      }
    } else requireThat(false);
    const unlocked = award(state, state.rank, op === "memory" && !!b.period);
    if (saved.rowCount && unlocked.length) await event("items", unlocked);
    if (state.stage !== oldLook.stage && saved.rowCount) await event("stage", state.stage);
    if (!saved.rowCount || JSON.stringify(look(state)) !== JSON.stringify(oldLook))
      await event("look", look(state));
    if (
      !saved.rowCount ||
      JSON.stringify(state) !== previous ||
      ["start", "pause", "resume", "finish", "log", "quest"].includes(String(op))
    ) {
      version++;
      await db.query(
        `INSERT INTO gb_companions(profile_id,state,version) VALUES($1,$2,$3)
    ON CONFLICT(profile_id) DO UPDATE SET state=excluded.state,version=excluded.version,updated_at=now()`,
        [id, state, version],
      );
    }
    return snapshot();
  });
}
