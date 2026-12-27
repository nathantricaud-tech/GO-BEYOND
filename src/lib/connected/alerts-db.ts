import type { Pool, PoolClient } from "pg";
import type { Device } from "../gb-push";
import { line, type AlertKind } from "./alerts";

// Recheck the underlying permission and content at read AND delivery time.
// A revoked invitation, hidden post, blocked peer or old membership is silent.
const live = `NOT EXISTS (SELECT 1 FROM gb_blocks b WHERE
  (b.actor=a.actor AND b.target=a.recipient) OR (b.target=a.actor AND b.actor=a.recipient))
  AND CASE a.kind
    WHEN 'direct' THEN EXISTS(
      SELECT 1 FROM gb_direct_messages d WHERE d.id=a.source AND d.sender=a.actor AND d.recipient=a.recipient AND NOT d.hidden AND NOT d.seen)
    WHEN 'friend' THEN EXISTS(
      SELECT 1 FROM gb_links l WHERE l.sender=a.actor AND l.recipient=a.recipient AND NOT l.accepted)
    WHEN 'invite' THEN EXISTS(
      SELECT 1 FROM gb_crew_invites i JOIN gb_crews g ON g.id=i.crew
      WHERE i.crew=a.topic AND i.invitee=a.recipient AND g.creator=a.actor AND i.expires>now())
    ELSE EXISTS(
      SELECT 1 FROM gb_posts p JOIN gb_members m ON m.crew=p.crew AND m.member=a.recipient
      JOIN gb_members h ON h.crew=p.crew AND h.member=a.actor
      WHERE p.id=a.source AND p.crew=a.topic AND p.author=a.actor AND NOT p.hidden
      AND p.created>=m.joined AND p.created>=h.joined)
  END`;

// Queue in the same transaction as the activity. The caller only delivers
// after COMMIT. Concurrent updates replace the older ID, never its successor.
export async function alert(
  db: PoolClient,
  queued: number[],
  actor: number,
  kind: AlertKind,
  topic: number,
  source: number | null,
  people?: number[],
) {
  const recipients =
    people ??
    (
      await db.query("SELECT member FROM gb_members WHERE crew=$1 AND member<>$2 ORDER BY member", [
        topic,
        actor,
      ])
    ).rows.map((r) => r.member);
  if (!recipients.length) return;
  const { rows } = await db.query(
    `INSERT INTO gb_crew_alerts(recipient,kind,topic,actor,source)
     SELECT recipient, $2, $3, $4, $5 FROM unnest($1::int[]) AS recipient WHERE recipient<>$4 ORDER BY recipient
     ON CONFLICT(recipient,kind,topic) DO UPDATE SET id=excluded.id,actor=excluded.actor,source=excluded.source
     WHERE excluded.source IS NULL OR gb_crew_alerts.source < excluded.source
     RETURNING id`,
    [recipients, kind, topic, actor, source],
  );
  for (const row of rows) queued.push(row.id);
}

export async function inbox(db: PoolClient, id: number) {
  const { rows } = await db.query(
    `SELECT a.id,a.kind,a.topic,a.source FROM gb_crew_alerts a
     WHERE a.recipient=$1 AND ${live} ORDER BY a.id DESC LIMIT 60`,
    [id],
  );
  return rows;
}

export async function dispatchCrew(
  pool: Pool,
  ids: number[],
  deliver: (device: Device, message: string) => Promise<number>,
) {
  if (!ids.length) return;
  // Limit bursts per device. All unread topics remain available in the app.
  const { rows } = await pool.query(
    `UPDATE gb_crew_devices d SET last_push=now()
      FROM gb_crew_alerts a WHERE a.id=ANY($1::int[]) AND d.profile_id=a.recipient AND ${live}
      AND (d.last_push IS NULL OR d.last_push<now()-interval '6 seconds')
      RETURNING d.profile_id,d.endpoint,d.keys,d.lang,a.kind,a.id`,
    [ids],
  );
  await Promise.all(
    rows.map(async (row) => {
      const payload = { type: "gb-crew", alert: row.id, body: line(row.kind, row.lang) };
      const status = await deliver({ endpoint: row.endpoint, keys: row.keys }, JSON.stringify(payload)).catch(
        () => 0,
      );
      if (status === 404 || status === 410)
        await pool.query("DELETE FROM gb_crew_devices WHERE profile_id=$1 AND endpoint=$2 AND keys=$3", [
          row.profile_id,
          row.endpoint,
          row.keys,
        ]);
    }),
  );
}
