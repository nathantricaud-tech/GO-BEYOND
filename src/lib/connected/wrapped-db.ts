// Assign all entries of a session to its UTC completion day, including overnight
// sessions. A live timer follows today. Standalone entries keep their original date.
// $1 always identifies the authenticated profile. One row per workout log.
export const activitySql = `SELECT w.*,s.id AS session_id,s.started,s.paused,s.ended,s.rest_ms,
    CASE WHEN s.id IS NULL THEN w.log_date
         ELSE (coalesce(s.ended,now()) AT TIME ZONE 'UTC')::date END AS activity_day
  FROM workout_logs w LEFT JOIN (
    SELECT DISTINCT ON (log_id) log_id,session_id,profile_id
    FROM gb_receipts WHERE profile_id=$1 AND session_id IS NOT NULL AND log_id IS NOT NULL
    ORDER BY log_id,created_at,request_id
  ) r ON r.profile_id=w.profile_id AND r.log_id=w.id
  LEFT JOIN gb_sessions s ON s.id=r.session_id AND s.profile_id=w.profile_id
  WHERE w.profile_id=$1`;

// A session counts only if it still has a workout entry belonging to the same person.
export const loggedSession = `EXISTS (
    SELECT 1 FROM gb_receipts link JOIN workout_logs w
    ON w.id=link.log_id AND w.profile_id=s.profile_id
    WHERE link.session_id=s.id AND link.profile_id=s.profile_id
  )`;

// For the notification job. The same definition as recap.blocks || recap.sessions.
// $1 is a YYYY-MM period, r is an opted-in reminder subscription.
export const canNotifyMonthly = `
  NOT EXISTS (SELECT 1 FROM gb_events e WHERE e.profile_id=r.profile_id
    AND e.detail=to_jsonb($1::text)
    AND (e.kind='wrapped-open' OR (e.kind='wrapped-pending' AND e.at > now()-interval '1 minute')))
  AND (EXISTS (SELECT 1 FROM workout_logs w WHERE w.profile_id=r.profile_id
        AND NOT EXISTS (SELECT 1 FROM gb_receipts link WHERE link.profile_id=w.profile_id
          AND link.log_id=w.id AND link.session_id IS NOT NULL)
        AND w.log_date >= ($1 || '-01')::date AND w.log_date < ($1 || '-01')::date + interval '1 month')
    OR EXISTS (SELECT 1 FROM gb_sessions s WHERE s.profile_id=r.profile_id
        AND s.ended >= (($1 || '-01')::timestamp AT TIME ZONE 'UTC')
        AND s.ended < ((($1 || '-01')::timestamp + interval '1 month') AT TIME ZONE 'UTC')
        AND ${loggedSession}))`;
