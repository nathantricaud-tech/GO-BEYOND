import { alert } from "./alerts-db";
import type { PoolClient } from "pg";
import { integer, limited, requireThat, uuid } from "./db";

export function message(value: unknown, max = 350) {
  const text = limited(value, max);
  requireThat(!/(@|https?:|www\.|\b\w+\.(com|fr|org|io|net)\b|(?:\d[ \-.]*){7}|[\u202a-\u202e])/i.test(text));
  return text;
}

const pair = `least(sender,recipient)=least($1::int,$2::int)
               AND greatest(sender,recipient)=greatest($1::int,$2::int)`;

async function friends(db: PoolClient, me: number, other: number) {
  // Lock the link through delivery. Removing a friend waits for in-flight writes,
  // then hides that conversation before a new friendship can be accepted.
  const link = await db.query(
    `SELECT 1 FROM gb_links WHERE accepted AND ${pair}
     AND NOT EXISTS (SELECT 1 FROM gb_blocks WHERE (actor=$1 AND target=$2) OR (actor=$2 AND target=$1))
     FOR SHARE`,
    [me, other],
  );
  requireThat(link.rowCount, 403);
}

export async function direct(
  db: PoolClient,
  id: number,
  op: string,
  b: Record<string, unknown>,
  queued: number[],
) {
  const other = integer(b.other);
  await friends(db, id, other);
  if (op === "sendDirect") {
    const inserted = await db.query(
      `INSERT INTO gb_direct_messages(sender,recipient,nonce,body)
       VALUES($1,$2,$3,$4) ON CONFLICT(sender,nonce) DO NOTHING RETURNING id`,
      [id, other, uuid(b.nonce), message(b.body)],
    );
    if (inserted.rowCount) await alert(db, queued, id, "direct", id, inserted.rows[0].id, [other]);
  } else if (op === "deleteDirect" || op === "reportDirect") {
    const report = op === "reportDirect";
    const updated = await db.query(
      `UPDATE gb_direct_messages SET hidden=true,reported=$4,body=CASE WHEN $4 THEN body ELSE '' END
       WHERE sender=$1 AND recipient=$2 AND id=$3 AND NOT hidden`,
      [report ? other : id, report ? id : other, integer(b.post), report],
    );
    requireThat(updated.rowCount, 403);
  }
  const pages = integer(b.pages ?? 1, 10);
  const size = pages * 50;
  const { rows } = await db.query(
    `SELECT id,sender AS author,body,created FROM gb_direct_messages
      WHERE ${pair} AND NOT hidden ORDER BY id DESC LIMIT $3`,
    [id, other, size + 1],
  );
  const items = rows.slice(0, size);
  if (items.length) {
    await db.query(
      `UPDATE gb_direct_messages SET seen=true
       WHERE recipient=$1 AND sender=$2 AND NOT seen AND NOT hidden AND id<=$3`,
      [id, other, items[0].id],
    );
  }
  return { items: items.reverse(), more: pages < 10 && rows.length > size };
}

export async function disconnect(db: PoolClient, id: number, other: number) {
  await db.query(
    `UPDATE gb_direct_messages SET hidden=true,body=''
                 WHERE ${pair} AND NOT hidden`,
    [id, other],
  );
  await db.query(
    `DELETE FROM gb_crew_invites i USING gb_crews g WHERE i.crew=g.id
     AND ((g.creator=$1 AND i.invitee=$2) OR (g.creator=$2 AND i.invitee=$1))`,
    [id, other],
  );
}

// Called with the graph lock held. An invitation never grants room access.
export async function inviteGroup(
  db: PoolClient,
  id: number,
  group: number,
  selected: unknown,
  queued: number[],
) {
  requireThat(Array.isArray(selected) && selected.length <= 11);
  const ids = selected.map((value) => integer(value));
  requireThat(new Set(ids).size === ids.length && !ids.includes(id));
  if (!ids.length) return;
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM (
       SELECT member FROM gb_members WHERE crew=$1
       UNION SELECT invitee FROM gb_crew_invites WHERE crew=$1 AND expires>now()
       UNION SELECT unnest($2::integer[])
     ) roster`,
    [group, ids],
  );
  requireThat(rows[0].n <= 12);
  for (const other of ids) {
    await friends(db, id, other);
    const invited = await db.query(
      `INSERT INTO gb_crew_invites(crew,invitee)
       SELECT $1,$2 WHERE NOT EXISTS (SELECT 1 FROM gb_members WHERE crew=$1 AND member=$2)
       ON CONFLICT(crew,invitee) DO UPDATE SET expires=excluded.expires
         WHERE gb_crew_invites.expires<=now()`,
      [group, other],
    );
    requireThat(invited.rowCount, 409);
  }
  await alert(db, queued, id, "invite", group, null, ids);
}

export async function respondGroup(db: PoolClient, id: number, group: number, yes: boolean) {
  const invite = await db.query(
    `DELETE FROM gb_crew_invites i USING gb_crews g WHERE i.crew=g.id AND i.crew=$1
     AND i.invitee=$2 AND i.expires>now() RETURNING g.creator`,
    [group, id],
  );
  requireThat(invite.rowCount, 403);
  if (!yes) return;
  const owner = invite.rows[0].creator;
  await friends(db, id, owner);
  const joined = await db.query(
    `INSERT INTO gb_members(crew,member)
     SELECT $1,$2 WHERE EXISTS (SELECT 1 FROM gb_members WHERE crew=$1 AND member=$3)
       AND (SELECT count(*) FROM gb_members WHERE crew=$1)<12
       AND NOT EXISTS (SELECT 1 FROM gb_members m JOIN gb_blocks b
         ON (b.actor=$2 AND b.target=m.member) OR (b.target=$2 AND b.actor=m.member)
         WHERE m.crew=$1)
     ON CONFLICT DO NOTHING`,
    [group, id, owner],
  );
  requireThat(joined.rowCount, 403);
}
