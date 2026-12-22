import type { Pool } from "pg";
import type { Device } from "./gb-push";
import { copy, say } from "./connected/copy";
import { monthName, previousMonth } from "./connected/monthly";
import { canNotifyMonthly } from "./connected/wrapped-db";
import { due, messages } from "./reminders";

// Today's existing cron invocation also covers the first of the month, whatever
// the weekday. One atomic claim per endpoint/day, with Wrapped taking priority.
export async function robotJobs(
  pool: Pool,
  now: Date,
  deliver: (device: Device, message: string) => Promise<number>,
) {
  const day = now.getUTCDay(),
    first = now.getUTCDate() === 1;
  const normal = [1, 3, 6].includes(day);
  if (!normal && !first) return { sent: 0, failed: 0 };
  const date = now.toISOString().slice(0, 10),
    period = previousMonth(now);
  const { rows } = await pool.query(
    `SELECT r.*,c.state->>'robot' AS robot,
      CASE WHEN r.week_of=date_trunc('week',$2::date)::date THEN r.sent ELSE 0 END AS used,
      $3::boolean AND (${canNotifyMonthly}) AS monthly,
      NOT EXISTS(SELECT 1 FROM workout_logs WHERE profile_id=r.profile_id AND log_date=$2::date) AS idle,
      (SELECT count(DISTINCT log_date)::int FROM workout_logs WHERE profile_id=r.profile_id
        AND log_date BETWEEN $2::date-6 AND $2::date) AS active
    FROM gb_reminders r LEFT JOIN gb_companions c ON c.profile_id=r.profile_id
    WHERE r.last_attempt IS DISTINCT FROM $2::date`,
    [period, date, first],
  );
  let sent = 0,
    failed = 0;
  const jobs = rows.filter((r) => r.monthly || (normal && r.idle && due(r.active, day, r.used)));
  await Promise.all(
    Array.from({ length: Math.min(10, jobs.length) }, async () => {
      while (jobs.length) {
        const r = jobs.pop();
        const ids = [r.profile_id, r.endpoint];
        const claim = await pool.query(
          "UPDATE gb_reminders SET last_attempt=$3::date WHERE profile_id=$1 AND endpoint=$2 AND last_attempt IS DISTINCT FROM $3::date",
          [...ids, date],
        );
        if (!claim.rowCount) continue;
        const lang = r.lang === "en" ? "en" : "fr";
        const id = r.cursor_no % 5;
        const message = r.monthly
          ? { type: "gb-wrapped", period, body: copy(lang)("wrappedReady") + " · " + monthName(period, lang) }
          : {
              id,
              body: r.robot && id % 2 === 0 ? say(r.robot, lang, [1, 1, 3, 3, 2][id]) : messages[lang][id],
            };
        const status = await deliver(r, JSON.stringify(message)).catch(() => 0);
        if (status === 404 || status === 410)
          await pool.query("DELETE FROM gb_reminders WHERE profile_id=$1 AND endpoint=$2", ids);
        else if (status >= 200 && status < 300) {
          if (!r.monthly)
            await pool.query(
              "UPDATE gb_reminders SET week_of=date_trunc('week',$4::date)::date,sent=$3,cursor_no=cursor_no+1 WHERE profile_id=$1 AND endpoint=$2",
              [...ids, r.used + 1, date],
            );
          sent++;
        } else failed++;
      }
    }),
  );
  return { sent, failed };
}
