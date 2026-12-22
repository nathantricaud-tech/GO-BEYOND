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
        AND w.log_date >= ($1 || '-01')::date AND w.log_date < ($1 || '-01')::date + interval '1 month')
    OR EXISTS (SELECT 1 FROM gb_sessions s WHERE s.profile_id=r.profile_id
        AND s.ended >= (($1 || '-01')::timestamp AT TIME ZONE 'UTC')
        AND s.ended < ((($1 || '-01')::timestamp + interval '1 month') AT TIME ZONE 'UTC')
        AND ${loggedSession}))`;
